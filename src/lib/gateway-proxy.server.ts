import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { gatewayBodySchema, gatewayOperation } from "./gateway-validation";
import { isGatewayKey } from "./gateway-key";
import { keepOpenAIChunks, postChat } from "./chat-route";
import { comboTargets, shouldFallback, COMBO_MEMBER_TIMEOUT_MS, clientModelList } from "./combos";
import { aliasTarget, withAliasIdentity } from "./aliases";
import { anthropicRequestBody, parseAnthropicMessage } from "./anthropic-response";
import { extractTokenUsage, observeTokenUsage } from "./token-usage";
import { recordTokenUsage } from "./token-usage.server";

export const gatewayHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, x-api-key, anthropic-version, anthropic-beta, x-app, x-stainless-lang, x-stainless-package-version, x-stainless-os, x-stainless-arch, x-stainless-runtime, x-stainless-runtime-version, x-stainless-retry-count, x-stainless-timeout, anthropic-dangerous-direct-browser-access",
  "Access-Control-Expose-Headers": "request-id, retry-after",
  "Cache-Control": "no-store",
};

export async function handleGateway(request: Request, path: string) {
  const fail = (message: string, status: number) => Response.json(
    { type: "error", error: { type: status === 401 ? "authentication_error" : status === 429 ? "rate_limit_error" : "invalid_request_error", message } },
    { status, headers: { ...gatewayHeaders, ...(status === 429 ? { "Retry-After": "60" } : {}) } },
  );
  const op = gatewayOperation(path, request.method);
  if (!op) return fail("Operação não disponível.", 404);
  const rawKey = request.headers.get("x-api-key") || request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!rawKey || !isGatewayKey(rawKey)) return fail("Informe uma chave do Tokens Gateway.", 401);
  let body: ReturnType<typeof gatewayBodySchema.parse> | undefined;
  if (request.method === "POST") {
    try {
      const text = await request.text();
      if (new TextEncoder().encode(text).length > 4_000_000) return fail("Requisição muito grande.", 413);
      body = gatewayBodySchema.parse(JSON.parse(text));
      if (op.needsMessages && !body.messages?.length) return fail("Envie as mensagens.", 400);
    } catch { return fail("Requisição inválida.", 400); }
  }
  const url = process.env["SUPABASE_URL"];
  const publishable = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !publishable) return fail("Gateway indisponível.", 503);
  const publicDb = createClient<Database>(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === `Bearer ${publishable}`) headers.delete("Authorization");
      headers.set("apikey", publishable);
      return fetch(input, { ...init, headers });
    } },
  });
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  // Only the hosting edge's canonical header is trusted; never x-forwarded-for.
  const ip = request.headers.get("cf-connecting-ip");
  const { data, error } = await publicDb.rpc("authorize_gateway_request", {
    p_hash: hash, p_scope: op.scope, ...(body?.model ? { p_model: body.model } : {}), ...(ip ? { p_ip: ip } : {}),
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return fail("Gateway indisponível.", 503);
  const auth = data as { status?: number; message?: string; user_id?: string; allowed_models?: string[] };
  if (auth.status !== 200 || !auth.user_id) return fail(auth.message ?? "Acesso não autorizado.", auth.status ?? 401);
  const ownerId = auth.user_id;
  // Privileged access starts only after the credential and all key policies passed.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: connections, error: connError } = await supabaseAdmin.from("connections")
    .select("id, base_url, api_key, models").eq("user_id", auth.user_id).eq("enabled", true).order("created_at");
  const { data: combos, error: comboError } = await supabaseAdmin.from("model_combos")
    .select("id, name, enabled, members").eq("user_id", auth.user_id).eq("enabled", true);
  const { data: aliases, error: aliasError } = await supabaseAdmin.from("model_aliases")
    .select("id, name, enabled, connection_id, model").eq("user_id", auth.user_id).eq("enabled", true);
  if (connError || comboError || aliasError) return fail("Gateway indisponível.", 503);
  if (op.scope === "models") return Response.json({ object: "list", data: clientModelList(combos ?? [], auth.allowed_models ?? []).map((id) => ({ id, object: "model", created: 0, owned_by: "tokens" })) }, { headers: gatewayHeaders });
  if (!body) return fail("Requisição inválida.", 400);
  const combo = combos?.find((c) => c.name === body.model);
  const alias = aliases?.find((a) => a.name === body.model);
  const aliasResolved = alias ? aliasTarget(alias, connections ?? []) : null;
  const targets = combo ? comboTargets(combo, connections ?? []) : aliasResolved ? [aliasResolved] : (connections ?? []).filter((c) => c.models.includes(body.model)).slice(0, 1).map((conn) => ({ conn, model: body.model }));
  if (!targets.length) return fail("Modelo não disponível em uma conexão ativa.", 404);
  const isAnthropicMessage = path === "v1/messages";
  let lastFail = fail("Não foi possível conectar ao provedor.", 502);
  for (const { conn, model } of targets) {
    let upstreamUrl: URL;
    try { upstreamUrl = new URL(conn.base_url.replace(/\/+$/, "") + op.upstream); }
    catch { lastFail = fail("Conexão inválida.", 502); continue; }
    if (upstreamUrl.protocol !== "https:") { lastFail = fail("O provedor precisa de uma conexão HTTPS.", 502); continue; }
    const headers = new Headers({ "Content-Type": "application/json", Authorization: `Bearer ${conn.api_key}`, "x-api-key": conn.api_key });
    for (const name of ["anthropic-version", "anthropic-beta", "x-app"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (path.includes("messages") && !headers.has("anthropic-version")) headers.set("anthropic-version", "2023-06-01");
    const memberBody = alias ? withAliasIdentity({ ...body, model }, alias.name, isAnthropicMessage) : { ...body, model };
    const streamOptions = "stream_options" in memberBody ? memberBody.stream_options : null;
    const upstreamBody = isAnthropicMessage ? anthropicRequestBody(memberBody) : op.upstream === "/chat/completions" && memberBody.stream
      ? { ...memberBody, stream_options: { ...(typeof streamOptions === "object" && streamOptions !== null ? streamOptions : {}), include_usage: true } }
      : memberBody;
    // Combo members get 30s to start replying; a slow member is abandoned for the next one.
    const slow = new AbortController();
    const timer = combo ? setTimeout(() => slow.abort(), COMBO_MEMBER_TIMEOUT_MS) : undefined;
    const init: RequestInit = { method: "POST", headers, body: JSON.stringify(upstreamBody), signal: combo ? AbortSignal.any([request.signal, slow.signal]) : request.signal, redirect: "manual" };
    let upstream: Response;
    try { upstream = op.upstream === "/chat/completions" ? await postChat(conn.base_url, init) : await fetch(upstreamUrl, init); }
    catch (e) {
      clearTimeout(timer);
      if (request.signal.aborted) return fail("Requisição interrompida.", 499);
      if (slow.signal.aborted) { console.warn("combo fallback", { combo: combo?.name, model, reason: "timeout" }); lastFail = fail("O modelo demorou mais de 30 segundos para responder.", 504); continue; }
      console.error("gateway upstream fetch failed", e instanceof Error ? e.message : e);
      lastFail = fail("Não foi possível conectar ao provedor.", 502); continue;
    }
    if (upstream.status >= 300) clearTimeout(timer);
    if (upstream.status >= 300 && upstream.status < 400) { await upstream.body?.cancel(); lastFail = fail("O provedor redirecionou a chamada.", 502); continue; }
    if (shouldFallback(upstream.status)) {
      // Never forward arbitrary provider errors: they may contain credentials.
      await upstream.body?.cancel();
      lastFail = fail(`O provedor recusou a operação (${upstream.status}).`, upstream.status);
      if (combo) console.warn("combo fallback", { combo: combo.name, model, status: upstream.status });
      continue;
    }
    if (!(isAnthropicMessage && !upstreamBody.stream)) clearTimeout(timer);
    const responseHeaders = new Headers(gatewayHeaders);
    for (const name of ["content-type", "request-id", "retry-after"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (isAnthropicMessage && !upstreamBody.stream) {
      try {
        let text: string;
        try { text = await upstream.text(); }
        catch { clearTimeout(timer); if (request.signal.aborted) return fail("Requisição interrompida.", 499); lastFail = fail("O modelo demorou mais de 30 segundos para responder.", 504); continue; }
        clearTimeout(timer);
        const message = parseAnthropicMessage(text);
        await recordTokenUsage(ownerId, extractTokenUsage(message));
        return Response.json(message, { status: upstream.status, headers: { ...Object.fromEntries(responseHeaders), "Content-Type": "application/json" } });
      } catch {
        console.error("gateway invalid Anthropic validation response", { model, status: upstream.status });
        lastFail = fail("O provedor retornou uma resposta incompatível com o Claude (mensagem ou uso de tokens inválido).", 502);
        continue;
      }
    }
    const isOpenAIStream = op.upstream === "/chat/completions" && upstream.body && (upstream.headers.get("content-type") ?? "").includes("event-stream");
    const tracked = upstream.body ? observeTokenUsage(upstream.body, (upstream.headers.get("content-type") ?? "").includes("event-stream"), (usage) => recordTokenUsage(ownerId, usage)) : null;
    return new Response(isOpenAIStream && tracked ? keepOpenAIChunks(tracked) : tracked, { status: upstream.status, headers: responseHeaders });
  }
  return lastFail;
}

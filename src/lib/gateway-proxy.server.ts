import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { gatewayBodySchema, gatewayOperation, responsesBodySchema, embeddingsBodySchema } from "./gateway-validation";
import { parseEmbeddingsResponse, readEmbeddingsResponse } from "./embeddings";
import { isGatewayKey } from "./gateway-key";
import { keepOpenAIChunks, postChat } from "./chat-route";
import { clientCombo, comboTargets, rotateTargets, shouldFallback, COMBO_MEMBER_TIMEOUT_MS, clientModelCatalog, prioritizeTimeoutReserve } from "./combos";
import { publicComboBody, publicComboEnvelope } from "./combo-response";
import { anthropicRequestBody, parseAnthropicMessage } from "./anthropic-response";
import { extractTokenUsage, observeTokenUsage } from "./token-usage";
import { recordTokenUsage } from "./token-usage.server";
import { keyBalanceSchema } from "./key-balance";
import { modelsForKeyPlan } from "./key-plans";
import { observeRequestLog, requestMetrics } from "./request-log";
import { startRequestLog, finishRequestLog } from "./request-log.server";
import { releaseRequestSlot } from "./request-slot.server";
import { isDeploy, deployChatUrl, deployRequest, deployMessage, deployStream } from "./deploy-protocol";
import { failureCause, readFailureResponse, sanitizeFailure, type RequestFailure } from "./request-failure";
import { withHourlyPromptCache } from "./prompt-cache";
import { AuxiliaryInputError, AUXILIARY_UNAVAILABLE, isAuxiliaryPath, readAuxiliaryRequest } from "./auxiliary-services";

function releaseBodyOnCancel(body: ReadableStream<Uint8Array>, release: () => Promise<void>) {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) controller.close();
        else controller.enqueue(chunk.value);
      } catch (error) { controller.error(error); }
    },
    async cancel(reason) {
      try { await reader.cancel(reason); } finally { await release(); }
    },
  });
}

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
      if (isAuxiliaryPath(path)) body = (await readAuxiliaryRequest(request, path)).body;
      else {
        const text = await request.text();
        if (new TextEncoder().encode(text).length > 4_000_000) return fail("Requisição muito grande.", 413);
        body = (path === "v1/embeddings" ? embeddingsBodySchema : path === "v1/responses" ? responsesBodySchema : gatewayBodySchema).parse(JSON.parse(text));
      }
      if (op.needsMessages && !body.messages?.length) return fail("Envie as mensagens.", 400);
    } catch (error) { return fail(error instanceof AuxiliaryInputError ? error.message : "Requisição inválida.", error instanceof AuxiliaryInputError ? error.status : 400); }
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
    p_hash: hash, p_scope: op.scope, p_acquire_slot: true, ...(body?.model ? { p_model: body.model } : {}), ...(ip ? { p_ip: ip } : {}),
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data)) return fail("Gateway indisponível.", 503);
  const auth = data as { status?: number; message?: string; id?: string; user_id?: string; allowed_models?: string[]; balance?: unknown; lease_id?: string };
  if (auth.status !== 200 || !auth.user_id) return fail(auth.message ?? "Acesso não autorizado.", auth.status ?? 401);
  const ownerId = auth.user_id;
  if (path === "v1/usage") {
    const balance = keyBalanceSchema.safeParse(auth.balance);
    if (!balance.success) return fail("Consulta de saldo indisponível.", 503);
    return Response.json(balance.data, { headers: gatewayHeaders });
  }
  // Privileged access starts only after the credential and all key policies passed.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (!auth.id) return fail("Gateway indisponível.", 503);
  const leaseId = typeof auth.lease_id === "string" ? auth.lease_id : null;
  let slotReleased = false;
  const releaseSlot = async () => {
    if (slotReleased) return;
    slotReleased = true;
    await releaseRequestSlot(leaseId, auth.id ?? null);
  };
  // Record which IP used the key; failures must never block the client request.
  if (ip) {
    const { error: ipError } = await supabaseAdmin.rpc("record_api_key_ip", { p_key_id: auth.id, p_user_id: ownerId, p_ip: ip });
    if (ipError) console.error("record_api_key_ip failed", ipError.message);
  }
  const { data: keyPlan, error: keyPlanError } = await supabaseAdmin.from("api_keys")
    .select("plan_code,name").eq("id", auth.id).eq("user_id", ownerId).single();
  if (keyPlanError || !keyPlan) { await releaseSlot(); return fail("Gateway indisponível.", 503); }
  const { data: connections, error: connError } = await supabaseAdmin.from("connections")
    .select("id, name, base_url, api_key, models").eq("user_id", auth.user_id).eq("enabled", true).order("created_at");
  const { data: combos, error: comboError } = await supabaseAdmin.from("model_combos")
    .select("id, name, enabled, members, rotate").eq("user_id", auth.user_id).eq("enabled", true);
  if (connError || comboError) { await releaseSlot(); return fail("Gateway indisponível.", 503); }
  const permitted = modelsForKeyPlan(keyPlan.plan_code, combos ?? []);
  const planCombos = (combos ?? []).filter((combo) => permitted.includes(combo.name));
  if (op.scope === "models") return Response.json(clientModelCatalog(planCombos, auth.allowed_models ?? []), { headers: gatewayHeaders });
  if (!body) { await releaseSlot(); return fail("Requisição inválida.", 400); }
  if (!permitted.includes(body.model)) { await releaseSlot(); return fail("Modelo não incluído no plano desta chave.", 403); }
  const combo = clientCombo(planCombos, body.model);
  if (!combo) { await releaseSlot(); return fail("Use um combo disponível para esta chave.", 404); }
  let targets = comboTargets(combo, connections ?? []);
  if (!targets.length) { await releaseSlot(); return fail("O combo não tem modelos ativos.", 404); }
  // Fail closed until real service models and separately metered packages exist.
  // A client-supplied field or environment flag must never turn these into free calls.
  if (isAuxiliaryPath(path)) { await releaseSlot(); return fail(AUXILIARY_UNAVAILABLE, 503); }
  // previous_response_id is stored by one provider only, so those continuations keep the saved order.
  const continuesStoredResponse = !!body && typeof (body as { previous_response_id?: unknown }).previous_response_id === "string";
  if (combo.rotate && targets.length > 1 && !continuesStoredResponse) {
    const { data: cursor, error: cursorError } = await supabaseAdmin.rpc("next_combo_rotation", { p_combo_id: combo.id });
    if (cursorError) console.error("combo rotation failed", cursorError.message);
    else targets = rotateTargets(targets, Number(cursor ?? 0));
  }
  const isAnthropicMessage = path === "v1/messages";
  const isEmbeddings = path === "v1/embeddings";
  const hourlyCacheRetries = new Set<string>();
  let lastFail = fail("Não foi possível conectar ao provedor.", 502);
  let afterTimeout = false;
  const selectReserve = () => {
    afterTimeout = true;
    targets = prioritizeTimeoutReserve(targets);
  };
  while (targets.length) {
    const target = targets.shift();
    if (!target) break;
    const { conn, model } = target;
    const deploy = isDeploy(conn.base_url) && (isAnthropicMessage || path === "v1/chat/completions");
    const logId = await startRequestLog({ user_id: ownerId, api_key_id: auth.id, connection_id: conn.id,
      client_name: keyPlan.name, provider_name: conn.name, model: combo.name, provider_model: model, endpoint: path });
    const started = performance.now();
    let upstreamStatus: number | null = null;
    const finish = (status: number, metrics?: ReturnType<typeof requestMetrics>, failure?: RequestFailure) => failure
      ? finishRequestLog(logId, started, status, metrics, upstreamStatus, sanitizeFailure(failure, [conn.api_key, rawKey]))
      : finishRequestLog(logId, started, status, metrics, upstreamStatus);
    const localFailure = (cause: string): RequestFailure => ({ cause, raw_response: null, truncated: false });
    // Deploy has no native tokenizer endpoint. Never charge an inference to guess a count.
    if (isDeploy(conn.base_url) && path === "v1/messages/count_tokens") {
      await finish(501, undefined, localFailure("A Deploy não oferece contagem nativa de tokens. Nenhum pedido foi enviado ao fornecedor.")); lastFail = fail("A Deploy não oferece contagem nativa de tokens; use outro membro do combo.", 501); continue;
    }
    let upstreamUrl: URL;
    try { upstreamUrl = new URL(deploy ? deployChatUrl(conn.base_url) : conn.base_url.replace(/\/+$/, "") + op.upstream); }
    catch { await finish(502, undefined, localFailure("O endereço da conexão é inválido.")); lastFail = fail("Conexão inválida.", 502); continue; }
    if (upstreamUrl.protocol !== "https:") { await finish(502, undefined, localFailure("O endereço do fornecedor não usa HTTPS.")); lastFail = fail("O provedor precisa de uma conexão HTTPS.", 502); continue; }
    const headers = new Headers({ "Content-Type": "application/json", Authorization: `Bearer ${conn.api_key}`, "x-api-key": conn.api_key });
    for (const name of deploy ? [] : ["anthropic-version", "anthropic-beta", "x-app"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (!deploy && path.includes("messages") && !headers.has("anthropic-version")) headers.set("anthropic-version", "2023-06-01");
    const memberBody = { ...body, model };
    const streamOptions = "stream_options" in memberBody ? memberBody.stream_options : null;
    const cacheAttempt = `${conn.id}:${model}`;
    let upstreamBody: Record<string, unknown>;
    let retryOriginalBody = false;
    try {
      if (isAnthropicMessage && !deploy) {
        const nativeBody = anthropicRequestBody(memberBody);
        if (hourlyCacheRetries.has(cacheAttempt)) upstreamBody = nativeBody;
        else {
          const cached = withHourlyPromptCache(nativeBody);
          upstreamBody = cached.body;
          retryOriginalBody = cached.changed;
        }
      } else if (deploy) upstreamBody = deployRequest(memberBody, isAnthropicMessage);
      else if (op.upstream === "/chat/completions" && memberBody.stream) {
        upstreamBody = { ...memberBody, stream_options: { ...(typeof streamOptions === "object" && streamOptions !== null ? streamOptions : {}), include_usage: true } };
      } else upstreamBody = memberBody;
    }
    catch (error) { await finish(400, undefined, localFailure(`Conversão recusada antes do envio à Deploy: ${error instanceof Error ? error.message : "campos incompatíveis"}`)); lastFail = fail("Este pedido contém campos não compatíveis com a Deploy.", 400); continue; }
    // Combo members get 90s to start replying; a slow member is abandoned for the next one.
    const slow = new AbortController();
    const timer = combo ? setTimeout(() => slow.abort(), COMBO_MEMBER_TIMEOUT_MS) : undefined;
    const init: RequestInit = { method: "POST", headers, body: JSON.stringify(upstreamBody), signal: combo ? AbortSignal.any([request.signal, slow.signal]) : request.signal, redirect: "manual" };
    let upstream: Response;
    try { upstream = !deploy && op.upstream === "/chat/completions" ? await postChat(conn.base_url, init) : await fetch(upstreamUrl, init); }
    catch (e) {
      clearTimeout(timer);
      const status = request.signal.aborted ? 499 : slow.signal.aborted ? 504 : 502;
      await finish(status, undefined, localFailure(status === 502 ? "Não foi possível estabelecer uma resposta do fornecedor." : failureCause(status, upstreamStatus)));
      if (request.signal.aborted) { await releaseSlot(); return fail("Requisição interrompida.", 499); }
      if (slow.signal.aborted) { selectReserve(); console.warn("combo fallback", { combo: combo?.name, model, reason: "timeout" }); lastFail = fail("O modelo demorou mais de 90 segundos para responder.", 504); continue; }
      console.error("gateway upstream fetch failed", e instanceof Error ? e.message : e);
      lastFail = fail("Não foi possível conectar ao provedor.", 502); continue;
    }
    upstreamStatus = upstream.status;
    if (upstream.status >= 300) clearTimeout(timer);
    if (upstream.status >= 300 && upstream.status < 400) { await finish(upstream.status); await upstream.body?.cancel(); lastFail = fail("O provedor redirecionou a chamada.", 502); continue; }
    if (shouldFallback(upstream.status)) {
      const evidence = await readFailureResponse(upstream);
      await finish(upstream.status, undefined, { cause: failureCause(upstream.status, upstream.status), ...evidence });
      // Never forward arbitrary provider errors: they may contain credentials.
      lastFail = fail(`O provedor recusou a operação (${upstream.status}).`, upstream.status);
      // A rejected cache option has not produced a response; retry the original request once.
      if (upstream.status === 400 && retryOriginalBody) {
        hourlyCacheRetries.add(cacheAttempt);
        targets.unshift(target);
        console.warn("prompt cache retry", { combo: combo.name, model, status: upstream.status });
        continue;
      }
      if (combo) console.warn("combo fallback", { combo: combo.name, model, status: upstream.status });
      continue;
    }
    if (!isEmbeddings && !((isAnthropicMessage || deploy) && !upstreamBody["stream"])) clearTimeout(timer);
    const responseHeaders = new Headers(gatewayHeaders);
    for (const name of ["content-type", "request-id", "retry-after"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (isEmbeddings) {
      let text: string | null = null;
      let result: ReturnType<typeof parseEmbeddingsResponse>;
      try {
        text = await readEmbeddingsResponse(upstream);
        result = parseEmbeddingsResponse(text, body["input"]);
      } catch (error) {
        clearTimeout(timer);
        const status = request.signal.aborted ? 499 : slow.signal.aborted ? 504 : 502;
        await finish(status, undefined, { cause: status === 502
          ? `A resposta de embeddings não passou pela validação: ${error instanceof Error ? error.message : "vetores inválidos"}`
          : failureCause(status, upstreamStatus), raw_response: text, truncated: false });
        if (request.signal.aborted) { await releaseSlot(); return fail("Requisição interrompida.", 499); }
        if (slow.signal.aborted) selectReserve();
        lastFail = fail(status === 504 ? "O modelo demorou mais de 90 segundos para responder." : "O provedor retornou uma resposta de embeddings inválida.", status);
        continue;
      }
      clearTimeout(timer);
      // Observe native usage once, before replacing the private member's model name.
      try {
        await finish(upstream.status, requestMetrics(result));
        await recordTokenUsage(ownerId, extractTokenUsage(result), auth.id, combo.name);
      } finally { await releaseSlot(); }
      return Response.json({ ...result, model: combo.name }, { status: upstream.status, headers: { ...gatewayHeaders, "Content-Type": "application/json" } });
    }
    if ((isAnthropicMessage || deploy) && !upstreamBody["stream"]) {
      let rawText: string | null = null;
      try {
        let text: string;
        try { text = await upstream.text(); }
        catch { clearTimeout(timer); const status = request.signal.aborted ? 499 : slow.signal.aborted ? 504 : 502; await finish(status, undefined, localFailure(status === 502 ? "A leitura da resposta do fornecedor foi interrompida." : failureCause(status, upstreamStatus))); if (request.signal.aborted) { await releaseSlot(); return fail("Requisição interrompida.", 499); } if (slow.signal.aborted) selectReserve(); lastFail = fail("O modelo demorou mais de 90 segundos para responder.", 504); continue; }
        rawText = text;
        clearTimeout(timer);
        const raw: unknown = deploy ? JSON.parse(text) : parseAnthropicMessage(text);
        // Conversion happens after native metrics extraction; never meter the rewritten envelope.
        const message = deploy ? isAnthropicMessage ? deployMessage(raw, combo.name) : { ...raw as Record<string, unknown>, model: combo.name } : raw;
        if (deploy && !isAnthropicMessage && (!raw || typeof raw !== "object" || !Array.isArray((raw as Record<string, unknown>)["choices"]) || (raw as Record<string, unknown>)["error"])) throw new Error("Invalid Deploy reply");
        await finish(upstream.status, requestMetrics(raw));
        await recordTokenUsage(ownerId, extractTokenUsage(raw), auth.id, combo.name);
        await releaseSlot();
        return Response.json(afterTimeout ? publicComboEnvelope(message, combo.name) : message, { status: upstream.status, headers: { ...Object.fromEntries(responseHeaders), "Content-Type": "application/json" } });
      } catch (error) {
        await finish(502, undefined, { cause: `A resposta do fornecedor não passou pela validação: ${error instanceof Error ? error.message : "mensagem ou uso de tokens inválido"}`, raw_response: rawText, truncated: false });
        console.error("gateway invalid Anthropic validation response", { model, status: upstream.status });
        lastFail = fail("O provedor retornou uma resposta incompatível com o Claude (mensagem ou uso de tokens inválido).", 502);
        continue;
      }
    }
    const isOpenAIStream = op.upstream === "/chat/completions" && upstream.body && (upstream.headers.get("content-type") ?? "").includes("event-stream");
    const logged = upstream.body ? observeRequestLog(upstream.body, (upstream.headers.get("content-type") ?? "").includes("event-stream"), async (status, metrics, failure) => {
      try { await finish(status, metrics, failure); } finally { await releaseSlot(); }
    }, upstream.status) : null;
    if (!logged) { await finish(upstream.status); await releaseSlot(); }
    const tracked = logged && path !== "v1/messages/count_tokens" ? observeTokenUsage(logged, (upstream.headers.get("content-type") ?? "").includes("event-stream"), (usage) => recordTokenUsage(ownerId, usage, auth.id, combo.name)) : logged;
    if (deploy && tracked) responseHeaders.set("content-type", "text/event-stream");
    const responseBody = deploy && tracked ? deployStream(tracked, combo.name, isAnthropicMessage) : isOpenAIStream && tracked ? keepOpenAIChunks(tracked) : tracked;
    const publicBody = afterTimeout && responseBody ? publicComboBody(responseBody, (responseHeaders.get("content-type") ?? "").includes("event-stream"), combo.name) : responseBody;
    return new Response(leaseId && publicBody ? releaseBodyOnCancel(publicBody, releaseSlot) : publicBody, { status: upstream.status, headers: responseHeaders });
  }
  await releaseSlot();
  return lastFail;
}

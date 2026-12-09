import { createClient } from "@supabase/supabase-js";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText } from "ai";
import type { Database, Json } from "@/integrations/supabase/types";
import { canTestModel, chatRequestSchema, validateChatMessages } from "./chat-validation";
import { isApprovedPanelRole } from "./panel-access";
import { comboTargets } from "./combos";
import { aliasIdentity, aliasTarget } from "./aliases";
import { keepOpenAIChunks, postChat } from "./chat-route";
import { observeTokenUsage } from "./token-usage";
import { recordTokenUsage } from "./token-usage.server";

export async function handleChat(request: Request) {
  const fail = (message: string, status: number) =>
    Response.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
  const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
  if (!token) return fail("Entre na sua conta para testar.", 401);
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return fail("O chat não está configurado.", 500);
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
  const { data: identity, error: authError } = await db.auth.getUser(token);
  if (authError || !identity.user) return fail("Sua sessão expirou. Entre novamente.", 401);
  const userId = identity.user.id;
  const { data: roles, error: roleError } = await db.from("user_roles").select("role").eq("user_id", identity.user.id);
  if (roleError || !roles?.some((row) => isApprovedPanelRole(row.role))) return fail("Acesso ao painel não autorizado.", 403);
  let body;
  let messages;
  try {
    body = chatRequestSchema.parse(await request.json());
    messages = await validateChatMessages(body.messages);
  } catch {
    return fail("Mensagem ou conversa inválida.", 400);
  }
  const { data: thread } = await db
    .from("chat_threads")
    .select("id")
    .eq("id", body.threadId)
    .single();
  if (!thread) return fail("Conversa não encontrada.", 404);
  let targets: { conn: { base_url: string; api_key: string }; model: string }[] = [];
  if (body.comboId) {
    const { data: combo } = await db.from("model_combos").select("id, name, enabled, members").eq("id", body.comboId).single();
    const { data: conns } = await db.from("connections").select("id, base_url, api_key, enabled, models");
    if (combo) targets = comboTargets(combo, conns ?? []);
  } else if (body.aliasId) {
    const { data: alias } = await db.from("model_aliases").select("id, name, enabled, connection_id, model").eq("id", body.aliasId).single();
    if (alias) {
      const { data: conns } = await db.from("connections").select("id, base_url, api_key, enabled, models");
      const resolved = aliasTarget(alias, conns ?? []);
      if (resolved) targets = [resolved];
    }
  } else if (body.connectionId) {
    const { data: conn } = await db.from("connections").select("base_url, api_key, enabled, models").eq("id", body.connectionId).single();
    if (conn && canTestModel(conn, body.model)) targets = [{ conn, model: body.model }];
  }
  if (!targets.length) return fail("Selecione um modelo de uma conexão ativa.", 400);
  const last = messages.at(-1);
  if (!last || last.role !== "user") return fail("Envie uma mensagem para testar.", 400);
  const { error: saveError } = await db.from("chat_messages").upsert(
    {
      thread_id: body.threadId,
      message_id: last.id,
      role: "user",
      parts: last.parts as NonNullable<Json>,
      model: body.model,
    },
    { onConflict: "thread_id,message_id" },
  );
  if (saveError) return fail("Não foi possível salvar sua mensagem.", 500);
  const title =
    messages
      .find((m) => m.role === "user")
      ?.parts.filter((p) => p.type === "text")
      .map((p) => p.text)
      .join(" ")
      .slice(0, 80) || "Nova conversa";
  const { error: titleError } = await db
    .from("chat_threads")
    .update({ title, updated_at: new Date().toISOString() })
    .eq("id", body.threadId);
  if (titleError) return fail("Não foi possível atualizar a conversa.", 500);
  const modelMessages = await convertToModelMessages(messages);
  const upstreamMessages = body.aliasId
    ? [{ role: "system", content: aliasIdentity(body.model) }, ...modelMessages]
    : modelMessages;
  let upstream: Response | undefined;
  let reason = "Não foi possível conectar ao provedor.";
  let status = 502;
  let used = targets[0];
  for (const target of targets) {
    const { conn, model } = target;
    try {
      const res = await postChat(conn.base_url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${conn.api_key}`, "x-api-key": conn.api_key },
        body: JSON.stringify({ model, messages: upstreamMessages, stream: true, stream_options: { include_usage: true } }),
        signal: request.signal,
      });
      if (res.ok) { upstream = res; used = target; break; }
      status = res.status;
      reason = `${model}: o provedor respondeu ${res.status}.`;
      try {
        const error = await res.json();
        const text = error?.error?.message ?? error?.message;
        if (typeof text === "string") reason = `${model}: ${text.replaceAll(conn.api_key, "[chave protegida]")}`;
      } catch { /* keep safe status message */ }
    } catch {
      if (request.signal.aborted) return fail("Teste interrompido.", 499);
      reason = `${model}: não foi possível conectar ao provedor.`;
      status = 502;
    }
  }
  if (!upstream || !used) return fail(reason, status);
  const conn = used.conn;
  const answeredBy = used.model;
  const tracked = upstream.body ? observeTokenUsage(upstream.body, true, (usage) => recordTokenUsage(userId, usage)) : null;
  const provider = createOpenAICompatible({
    name: "connected",
    baseURL: conn.base_url.replace(/\/+$/, ""),
    fetch: async () => new Response(tracked ? keepOpenAIChunks(tracked) : null, { status: upstream.status, headers: upstream.headers }),
  });
  const result = streamText({
    model: provider(answeredBy),
    messages: modelMessages,
    maxRetries: 0,
    abortSignal: request.signal,
  });
  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    generateMessageId: () => crypto.randomUUID(),
    headers: { "Cache-Control": "no-store" },
    onError: () => "O provedor não concluiu a resposta. Confira a conexão.",
    onFinish: async ({ responseMessage }) => {
      const { error } = await db.from("chat_messages").upsert(
        {
          thread_id: body.threadId,
          message_id: responseMessage.id,
          role: "assistant",
          parts: responseMessage.parts.filter((part) => part.type === "text") as NonNullable<Json>,
          model: body.comboId || body.aliasId ? `${body.model} → ${answeredBy}` : answeredBy,
        },
        { onConflict: "thread_id,message_id" },
      );
      if (error) throw new Error("Não foi possível salvar a resposta.");
    },
  });
}

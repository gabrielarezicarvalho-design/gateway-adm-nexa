import { createClient } from "@supabase/supabase-js";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { convertToModelMessages, streamText } from "ai";
import type { Database, Json } from "@/integrations/supabase/types";
import { canTestModel, chatRequestSchema, validateChatMessages } from "./chat-validation";
import { isApprovedPanelRole } from "./panel-access";
import { keepOpenAIChunks, postChat } from "./chat-route";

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
  const { data: conn } = await db
    .from("connections")
    .select("base_url, api_key, enabled, models")
    .eq("id", body.connectionId)
    .single();
  if (!conn || !canTestModel(conn, body.model))
    return fail("Selecione um modelo de uma conexão ativa.", 400);
  const last = messages.at(-1);
  if (!last || last.role !== "user") return fail("Envie uma mensagem para testar.", 400);
  const { error: saveError } = await db.from("chat_messages").upsert(
    {
      thread_id: body.threadId,
      message_id: last.id,
      role: "user",
      parts: last.parts as Json,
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
  let upstream: Response;
  try {
    upstream = await postChat(conn.base_url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${conn.api_key}`,
        "x-api-key": conn.api_key,
      },
      body: JSON.stringify({ model: body.model, messages: modelMessages, stream: true }),
      signal: request.signal,
    });
  } catch {
    return fail(
      request.signal.aborted ? "Teste interrompido." : "Não foi possível conectar ao provedor.",
      request.signal.aborted ? 499 : 502,
    );
  }
  if (!upstream.ok) {
    let reason = `O provedor respondeu ${upstream.status}.`;
    try {
      const error = await upstream.json();
      const text = error?.error?.message ?? error?.message;
      if (typeof text === "string") reason = text.replaceAll(conn.api_key, "[chave protegida]");
    } catch {
      /* keep safe status message */
    }
    return fail(reason, upstream.status);
  }
  const provider = createOpenAICompatible({
    name: "connected",
    baseURL: conn.base_url.replace(/\/+$/, ""),
    fetch: async () => new Response(upstream.body ? keepOpenAIChunks(upstream.body) : null, { status: upstream.status, headers: upstream.headers }),
  });
  const result = streamText({
    model: provider(body.model),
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
          parts: responseMessage.parts.filter((part) => part.type === "text") as Json,
          model: body.model,
        },
        { onConflict: "thread_id,message_id" },
      );
      if (error) throw new Error("Não foi possível salvar a resposta.");
    },
  });
}

import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMBO_MEMBER_TIMEOUT_MS } from "@/lib/combos";

const { authorization, post, release, logs, save, state } = vi.hoisted(() => ({
  authorization: vi.fn(),
  post: vi.fn(),
  release: vi.fn(async () => undefined),
  logs: { start: vi.fn(async () => "log-a"), finish: vi.fn(async () => undefined) },
  save: vi.fn(async () => undefined),
  state: { models: ["first", "second"], plan: "tokens" },
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/chat-route", () => ({ postChat: post, keepOpenAIChunks: (body: ReadableStream<Uint8Array>) => body }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: save }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: logs.start, finishRequestLog: logs.finish }));
vi.mock("@/lib/request-slot.server", () => ({ releaseRequestSlot: release }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; },
        eq() { return this; },
        single: async () => ({ data: { plan_code: state.plan, name: "Cliente teste" }, error: null }),
      };
      const data = table === "connections"
        ? [{ id: "connection-a", name: "Fornecedor teste", base_url: "https://provider.invalid/v1", api_key: "provider-test", models: state.models }]
        : [{
            id: "combo-a",
            name: "claude-opus-5-5",
            enabled: true,
            rotate: false,
            members: state.models.map((model) => ({ connection_id: "connection-a", model })),
          }];
      return Object.assign(Promise.resolve({ data, error: null }), {
        select() { return this; },
        eq() { return this; },
        order() { return this; },
      });
    },
  },
}));

import { handleGateway } from "@/lib/gateway-proxy.server";

function callGateway(stream = false, signal?: AbortSignal) {
  return handleGateway(new Request("https://gateway.invalid/api/public/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-opus-5-5",
      stream,
      messages: [{ role: "user", content: "Oi" }],
    }),
    ...(signal ? { signal } : {}),
  }), "v1/chat/completions");
}

function waitUntilAborted(init?: RequestInit) {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    const abort = () => reject(new DOMException("Tempo esgotado", "AbortError"));
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

describe("troca por tempo limite do combo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    post.mockReset();
    vi.useFakeTimers();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    state.models = ["first", "second"];
    state.plan = "tokens";
    authorization.mockResolvedValue({
      error: null,
      data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [], lease_id: "lease-a" },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("após o limite sem resposta, abandona o modelo atual e chama o seguinte", async () => {
    expect(COMBO_MEMBER_TIMEOUT_MS).toBe(90_000);
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    post.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "Respondido pelo segundo" } }] }));

    const pending = callGateway();
    for (let attempt = 0; attempt < 20 && post.mock.calls.length === 0; attempt += 1) await vi.advanceTimersByTimeAsync(0);
    expect(post).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(COMBO_MEMBER_TIMEOUT_MS - 1);
    expect(post).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);
    const response = await pending;

    expect(response.status).toBe(200);
    expect(post).toHaveBeenCalledTimes(2);
    const secondCall = post.mock.calls[1];
    expect(JSON.parse(String(secondCall?.[1]?.body)).model).toBe("second");
    expect(logs.finish).toHaveBeenCalledWith("log-a", expect.any(Number), 504, undefined, null, expect.objectContaining({ raw_response: null, cause: expect.stringContaining("prazo de espera") }));
  });

  async function waitForFirstAttempt() {
    for (let attempt = 0; attempt < 100 && post.mock.calls.length === 0; attempt += 1) await vi.advanceTimersByTimeAsync(0);
    expect(post).toHaveBeenCalledTimes(1);
  }

  it("prioriza claude-nexa-economy e mantém o combo público e consumo real", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    // Queue the timeout first, then the Economy answer.
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    post.mockResolvedValueOnce(Response.json({ model: "claude-nexa-economy", choices: [{ message: { content: "Resposta reserva" } }], usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 } }));
    const pending = callGateway();
    await waitForFirstAttempt();
    await vi.advanceTimersByTimeAsync(89_999);
    expect(post).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    const response = await pending;
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.model).toBe("claude-opus-5-5");
    expect(result.choices[0].message.content).toBe("Resposta reserva");
    expect(post.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model)).toEqual(["first", "claude-nexa-economy"]);
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 12, output: 8, total: 20 }, "key-a", "claude-opus-5-5");
    expect(logs.start).toHaveBeenCalledWith(expect.objectContaining({ model: "claude-opus-5-5", provider_model: "claude-nexa-economy" }));
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("oculta a reserva no streaming sem remover ferramentas ou uso", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    const raw = 'data: {"model":"claude-nexa-economy","choices":[{"delta":{"tool_calls":[{"index":0,"id":"tool-a","function":{"name":"read_file","arguments":"{}"}}]}}]}\n\ndata: {"model":"claude-nexa-economy","choices":[],"usage":{"prompt_tokens":3,"completion_tokens":2,"total_tokens":5}}\n\ndata: [DONE]\n\n';
    post.mockResolvedValueOnce(new Response(raw, { headers: { "Content-Type": "text/event-stream" } }));
    const pending = callGateway(true);
    await waitForFirstAttempt();
    await vi.advanceTimersByTimeAsync(90_000);
    const response = await pending;
    const text = await response.text();
    expect(response.status).toBe(200);
    expect(text).not.toContain("claude-nexa-economy");
    expect(text).toContain('"model":"claude-opus-5-5"');
    expect(text).toContain('"name":"read_file"');
    expect(text).toContain("[DONE]");
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 3, output: 2, total: 5 }, "key-a", "claude-opus-5-5");
  });

  it("não repete a reserva se ela também esgotar os 90 segundos", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    post.mockResolvedValueOnce(Response.json({ model: "second", choices: [{ message: { content: "Terceira tentativa" } }] }));
    const pending = callGateway();
    await waitForFirstAttempt();
    await vi.advanceTimersByTimeAsync(180_000);
    const response = await pending;
    expect(response.status).toBe(200);
    expect(post.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model)).toEqual(["first", "claude-nexa-economy", "second"]);
    expect((await response.json()).model).toBe("claude-opus-5-5");
  });

  it("não usa reserva quando o cliente cancela antes do prazo", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    const abort = new AbortController();
    post.mockImplementationOnce((_base: string, init?: RequestInit) => waitUntilAborted(init));
    const pending = callGateway(false, abort.signal);
    await waitForFirstAttempt();
    await vi.advanceTimersByTimeAsync(10);
    abort.abort();
    expect((await pending).status).toBe(499);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("não usa reserva para um pedido recusado pelo plano", async () => {
    state.models = ["first", "claude-nexa-economy"];
    state.plan = "cc_monthly_gpt_pro";
    expect((await callGateway()).status).toBe(403);
    expect(post).not.toHaveBeenCalled();
  });

  it("não troca uma resposta contínua que já começou a ser entregue", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    post.mockResolvedValueOnce(new Response('data: {"choices":[{"delta":{"content":"Parcial"}}]}\n\n', { headers: { "Content-Type": "text/event-stream" } }));
    const response = await callGateway(true);
    await vi.advanceTimersByTimeAsync(90_000);
    expect(await response.text()).toContain("Parcial");
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("prioriza Economy no pedido Claude e registra somente o consumo da resposta", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    const upstream = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", upstream);
    upstream.mockImplementationOnce((_url, init) => waitUntilAborted(init));
    upstream.mockResolvedValueOnce(Response.json({ id: "msg-reserve", type: "message", role: "assistant", model: "claude-nexa-economy", content: [{ type: "text", text: "Olá, Gabriel" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 14, output_tokens: 4 } }));
    const pending = handleGateway(new Request("https://gateway.invalid/api/public/v1/messages", {
      method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-opus-5-5", stream: false, max_tokens: 64, messages: [{ role: "user", content: "Me cumprimente" }] }),
    }), "v1/messages");
    for (let attempt = 0; attempt < 100 && upstream.mock.calls.length === 0; attempt += 1) await vi.advanceTimersByTimeAsync(0);
    expect(upstream).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(90_000);
    const response = await pending;
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.model).toBe("claude-opus-5-5");
    expect(result.content).toEqual([{ type: "text", text: "Olá, Gabriel" }]);
    expect(upstream.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model)).toEqual(["first", "claude-nexa-economy"]);
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 14, output: 4, total: 18 }, "key-a", "claude-opus-5-5");
  });

  it("também prioriza a reserva se o corpo Claude parar antes da entrega", async () => {
    state.models = ["first", "second", "claude-nexa-economy"];
    const upstream = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", upstream);
    upstream.mockImplementationOnce(async (_url, init) => new Response(new ReadableStream<Uint8Array>({ start(controller) {
      init?.signal?.addEventListener("abort", () => controller.error(new DOMException("Tempo esgotado", "AbortError")), { once: true });
    } }), { headers: { "Content-Type": "application/json" } }));
    upstream.mockResolvedValueOnce(Response.json({ id: "msg-reserve", type: "message", role: "assistant", model: "claude-nexa-economy", content: [{ type: "text", text: "Reserva" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 3, output_tokens: 1 } }));
    const pending = handleGateway(new Request("https://gateway.invalid/api/public/v1/messages", {
      method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-opus-5-5", stream: false, max_tokens: 64, messages: [{ role: "user", content: "Oi" }] }),
    }), "v1/messages");
    for (let attempt = 0; attempt < 100 && upstream.mock.calls.length === 0; attempt += 1) await vi.advanceTimersByTimeAsync(0);
    expect(upstream).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(90_000);
    const response = await pending;
    expect(response.status).toBe(200);
    expect((await response.json()).model).toBe("claude-opus-5-5");
    expect(upstream.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).model)).toEqual(["first", "claude-nexa-economy"]);
  });
});

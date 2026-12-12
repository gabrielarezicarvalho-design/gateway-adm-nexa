import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authorization, save, state } = vi.hoisted(() => ({
  authorization: vi.fn(), save: vi.fn(), state: { plan: "tokens" },
}));
const logs = vi.hoisted(() => ({ start: vi.fn(async () => "log-a"), finish: vi.fn(async () => undefined) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: save }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: logs.start, finishRequestLog: logs.finish }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; }, eq() { return this; },
        single: async () => ({ data: { plan_code: state.plan, name: "Client test" }, error: null }),
      };
      const data = table === "connections"
        ? [{ id: "a", name: "Provider test", base_url: "https://provider.invalid/v1", api_key: "provider-test", models: ["native-gpt"] }]
        : [{ id: "combo-a", name: "gpt-6-astra", enabled: true, members: [{ connection_id: "a", model: "native-gpt" }] }];
      return Object.assign(Promise.resolve({ data, error: null }), {
        select() { return this; }, eq() { return this; }, order() { return this; },
      });
    },
  },
}));
import { handleGateway } from "@/lib/gateway-proxy.server";

const payload = {
  model: "gpt-6-astra", input: [{ role: "user", content: "Leia o arquivo" }], stream: true,
  tools: [{ type: "function", name: "read_file", parameters: { type: "object", properties: { path: { type: "string" } } } }],
  tool_choice: "auto", instructions: "Solicite aprovação para alterações.",
};
const call = (body: unknown = payload, key = `sk-nx-${"a".repeat(48)}`) => handleGateway(new Request("https://gateway.invalid/api/public/v1/responses", {
  method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
}), "v1/responses");

describe("Codex Responses gateway", () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("fetch", upstream);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    state.plan = "tokens";
    authorization.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [] } });
    save.mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("preserves native tool events and records the authorized key's actual usage", async () => {
    const events = [
      { type: "response.output_item.added", item: { type: "function_call", call_id: "call-a", name: "read_file", arguments: "" } },
      { type: "response.function_call_arguments.delta", delta: '{"path":"README.md"}' },
      { type: "response.output_item.done", item: { type: "function_call", call_id: "call-a", name: "read_file", arguments: '{"path":"README.md"}' } },
      { type: "response.output_text.delta", delta: "Olá" },
      { type: "response.completed", response: { id: "resp-a", usage: { input_tokens: 12, output_tokens: 8, total_tokens: 20 } } },
    ];
    const raw = events.map((event) => `event: ${event.type}\r\ndata: ${JSON.stringify(event)}\r\n\r\n`).join("");
    const bytes = new TextEncoder().encode(raw);
    upstream.mockResolvedValue(new Response(new ReadableStream({ start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 7) controller.enqueue(bytes.slice(offset, offset + 7));
      controller.close();
    } }), { headers: { "Content-Type": "text/event-stream" } }));
    const response = await call();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(raw);
    const invocation = upstream.mock.calls[0];
    if (!invocation) throw new Error("Missing upstream call");
    expect(String(invocation[0])).toBe("https://provider.invalid/v1/responses");
    expect(JSON.parse(String(invocation[1]?.body))).toEqual({ ...payload, model: "native-gpt" });
    expect(new Headers(invocation[1]?.headers).get("Authorization")).toBe("Bearer provider-test");
    expect(authorization).toHaveBeenCalledWith("authorize_gateway_request", expect.objectContaining({ p_scope: "chat", p_model: "gpt-6-astra" }));
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 12, output: 8, total: 20 }, "key-a", "gpt-6-astra");
    expect(logs.start).toHaveBeenCalledExactlyOnceWith({ user_id: "owner-a", api_key_id: "key-a", connection_id: "a", client_name: "Client test", provider_name: "Provider test", model: "gpt-6-astra", provider_model: "native-gpt", endpoint: "v1/responses" });
    expect(logs.finish).toHaveBeenCalledExactlyOnceWith("log-a", expect.any(Number), 200, { input_tokens: 12, output_tokens: 8, cache_read_tokens: null, cache_creation_tokens: null }, 200);
  });
  it("passes JSON and function outputs unchanged, without estimating unreported usage", async () => {
    const result = { id: "resp-a", object: "response", output: [{ type: "function_call", name: "read_file", call_id: "call-a", arguments: "{}" }] };
    upstream.mockResolvedValue(Response.json(result));
    const body = { ...payload, stream: false, input: [{ type: "function_call_output", call_id: "call-a", output: "conteúdo" }] };
    expect(await (await call(body)).json()).toEqual(result);
    expect(save).not.toHaveBeenCalled();
    const invocation = upstream.mock.calls[0];
    expect(JSON.parse(String(invocation?.[1]?.body))).toEqual({ ...body, model: "native-gpt" });
  });
  it("records non-streaming Responses usage", async () => {
    const result = { id: "resp-a", object: "response", output: [], usage: { input_tokens: 3, output_tokens: 4, total_tokens: 7 } };
    upstream.mockResolvedValue(Response.json(result));
    expect(await (await call({ ...payload, stream: false })).json()).toEqual(result);
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 3, output: 4, total: 7 }, "key-a", "gpt-6-astra");
  });
  it("rejects invalid keys before authorization or provider access", async () => {
    expect((await call(payload, "invalid")).status).toBe(401);
    expect(authorization).not.toHaveBeenCalled();
    expect(upstream).not.toHaveBeenCalled();
    expect(logs.start).not.toHaveBeenCalled();
  });
  it.each([401, 403, 429])("preserves credential policy refusal %s", async (status) => {
    authorization.mockResolvedValue({ error: null, data: { status, message: "Acesso negado" } });
    expect((await call()).status).toBe(status);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("blocks models outside the key plan on Responses too", async () => {
    state.plan = "cc_monthly_pro";
    expect((await call()).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("rejects individual provider models rather than exposing them", async () => {
    expect((await call({ ...payload, model: "native-gpt" })).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("rejects malformed input before calling the provider", async () => {
    expect((await call({ model: "gpt-6-astra", input: 42 })).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("does not convert unsupported provider Responses to chat or leak provider errors", async () => {
    upstream.mockResolvedValue(new Response("private provider diagnostics", { status: 404 }));
    const response = await call();
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain("private provider diagnostics");
    expect(upstream).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
    expect(logs.finish).toHaveBeenCalledExactlyOnceWith("log-a", expect.any(Number), 404, undefined, 404, expect.objectContaining({ raw_response: "private provider diagnostics", cause: expect.stringContaining("HTTP 404") }));
  });
});
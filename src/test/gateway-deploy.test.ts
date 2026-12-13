import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authorize, save, release, start, finish, state } = vi.hoisted(() => ({
  authorize: vi.fn(), save: vi.fn(async () => undefined), release: vi.fn(async () => undefined), start: vi.fn(async () => "log-a"), finish: vi.fn(async () => undefined),
  state: { base: "https://api.deploy.com/api/v1", fallback: false },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorize }) }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: save }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: start, finishRequestLog: finish }));
vi.mock("@/lib/request-slot.server", () => ({ releaseRequestSlot: release }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from(table: string) {
    if (table === "api_keys") return { select() { return this; }, eq() { return this; }, single: async () => ({ data: { plan_code: "tokens", name: "Test" }, error: null }) };
    const connections = [{ id: "deploy", name: "Deploy", base_url: state.base, api_key: "provider-test", models: ["deepseek-real"] }, { id: "native", name: "Other", base_url: "https://native.invalid/v1", api_key: "native-test", models: ["native-real"] }];
    const data = table === "connections" ? connections : [{ id: "combo-a", name: "claude-opus-5-5", enabled: true, rotate: false, members: [{ connection_id: "deploy", model: "deepseek-real" }, ...(state.fallback ? [{ connection_id: "native", model: "native-real" }] : [])] }];
    return Object.assign(Promise.resolve({ data, error: null }), { select() { return this; }, eq() { return this; }, order() { return this; } });
  },
} }));
import { handleGateway } from "@/lib/gateway-proxy.server";

const native = { id: "msg-a", type: "message", role: "assistant", model: "native-real", content: [{ type: "text", text: "Hi" }], stop_reason: "end_turn", usage: { input_tokens: 9, output_tokens: 3 } };
const openai = { id: "chat-a", model: "deepseek-real", choices: [{ message: { role: "assistant", content: "Hi" }, finish_reason: "stop" }], usage: { prompt_tokens: 9, completion_tokens: 3, total_tokens: 12 } };
const call = (path = "v1/messages", stream = false) => handleGateway(new Request(`https://gateway.invalid/${path}`, { method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: "claude-opus-5-5", max_tokens: 30, stream, store: true, messages: [{ role: "user", content: "Hi" }] }) }), path);

describe("Deploy in the authenticated combo gateway", () => {
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubGlobal("crypto", webcrypto); vi.stubEnv("SUPABASE_URL", "https://database.invalid"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    authorize.mockResolvedValue({ data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [], lease_id: "lease-a" }, error: null });
    state.base = "https://api.deploy.com/api/v1"; state.fallback = false;
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("sends Messages as OpenAI to Deploy, returns Claude JSON and charges raw usage exactly once", async () => {
    const upstream = vi.fn(async () => Response.json(openai)); vi.stubGlobal("fetch", upstream);
    const response = await call(); expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ type: "message", model: "claude-opus-5-5", usage: { input_tokens: 9, output_tokens: 3 } });
    expect(upstream).toHaveBeenCalledOnce();
    const [url, init] = upstream.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://api.deploy.com/api/v1/chat/completions");
    expect(JSON.parse(String(init.body))).toEqual({ model: "deepseek-real", max_tokens: 30, stream: false, messages: [{ role: "user", content: "Hi" }] });
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 9, output: 3, total: 12 }, "key-a", "claude-opus-5-5");
    expect(release).toHaveBeenCalledOnce(); expect(start).toHaveBeenCalledWith(expect.objectContaining({ provider_model: "deepseek-real", model: "claude-opus-5-5" }));
  });
  it("keeps other providers' Messages payload and JSON native", async () => {
    state.base = "https://other.invalid/v1";
    const upstream = vi.fn(async () => Response.json(native)); vi.stubGlobal("fetch", upstream);
    expect(await (await call()).json()).toEqual({ ...native, model: "claude-opus-5-5" });
    const [url, init] = upstream.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://other.invalid/v1/messages");
    expect(JSON.parse(String(init.body))).toMatchObject({ store: true, cache_control: { type: "ephemeral", ttl: "1h" } });
  });
  it("retries the original Messages body once when a provider refuses 1-hour caching", async () => {
    state.base = "https://other.invalid/v1";
    const upstream = vi.fn().mockResolvedValueOnce(new Response("cache unsupported", { status: 400 })).mockResolvedValueOnce(Response.json(native));
    vi.stubGlobal("fetch", upstream);
    expect((await call()).status).toBe(200);
    expect(upstream).toHaveBeenCalledTimes(2);
    const first = JSON.parse(String((upstream.mock.calls[0] as unknown as [URL, RequestInit])[1].body));
    const retry = JSON.parse(String((upstream.mock.calls[1] as unknown as [URL, RequestInit])[1].body));
    expect(first.cache_control).toEqual({ type: "ephemeral", ttl: "1h" });
    expect(retry).not.toHaveProperty("cache_control");
    expect(save).toHaveBeenCalledOnce();
  });
  it("falls back in the original protocol when Deploy refuses a request", async () => {
    state.fallback = true;
    const upstream = vi.fn().mockResolvedValueOnce(new Response("private error", { status: 400 })).mockResolvedValueOnce(Response.json(native)); vi.stubGlobal("fetch", upstream);
    expect(await (await call()).json()).toEqual({ ...native, model: "claude-opus-5-5" }); expect(upstream).toHaveBeenCalledTimes(2);
    expect(String(upstream.mock.calls[1]?.[0])).toBe("https://native.invalid/v1/messages"); expect(save).toHaveBeenCalledOnce();
  });
  it("skips unsupported count_tokens without making a billable Deploy request", async () => {
    state.fallback = true;
    const upstream = vi.fn(async (_input: unknown, _init?: RequestInit) => Response.json({ input_tokens: 9 })); vi.stubGlobal("fetch", upstream);
    expect(await (await call("v1/messages/count_tokens")).json()).toEqual({ input_tokens: 9 });
    expect(upstream).toHaveBeenCalledOnce(); expect(String(upstream.mock.calls[0]?.[0])).toBe("https://native.invalid/v1/messages/count_tokens"); expect(save).not.toHaveBeenCalled();
    expect(JSON.parse(String((upstream.mock.calls[0] as unknown as [URL, RequestInit])[1].body))).not.toHaveProperty("cache_control");
  });
  it("converts streaming only after raw usage observers and releases the slot", async () => {
    const text = 'data: {"id":"chat-a","choices":[{"delta":{"content":"Hi"},"finish_reason":null}]}\n\n' + 'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\n' + `data: ${JSON.stringify({ choices: [], usage: openai.usage })}\n\ndata: [DONE]\n\n`;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(text, { headers: { "content-type": "text/event-stream" } })));
    const response = await call("v1/messages", true); expect(response.headers.get("content-type")).toBe("text/event-stream");
    const output = await response.text(); expect(output).toContain('"type":"message_stop"'); expect(output).toContain('"model":"claude-opus-5-5"');
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 9, output: 3, total: 12 }, "key-a", "claude-opus-5-5"); expect(release).toHaveBeenCalledOnce();
    expect(finish).toHaveBeenCalledWith("log-a", expect.any(Number), 200, expect.objectContaining({ input_tokens: 9, output_tokens: 3 }), 200);
  });
  it("rewrites the combo model on native OpenAI JSON and removes store on Deploy only", async () => {
    const upstream = vi.fn(async () => Response.json(openai)); vi.stubGlobal("fetch", upstream);
    expect(await (await call("v1/chat/completions")).json()).toEqual({ ...openai, model: "claude-opus-5-5" });
    expect(JSON.parse(String((upstream.mock.calls[0] as unknown as [URL, RequestInit])[1].body))).not.toHaveProperty("store");
  });
  it("retains credential authorization before any Deploy request", async () => {
    authorize.mockResolvedValue({ data: { status: 429, message: "Limited" }, error: null });
    const upstream = vi.fn(); vi.stubGlobal("fetch", upstream);
    expect((await call()).status).toBe(429); expect(upstream).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
  });
  it("never switches providers after a partially delivered Deploy stream fails", async () => {
    state.fallback = true;
    const upstream = vi.fn(async () => new Response('data: {"choices":[{"delta":{"content":"Hi"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n', { headers: { "content-type": "text/event-stream" } }));
    vi.stubGlobal("fetch", upstream);
    const response = await call("v1/messages", true);
    await expect(response.text()).rejects.toThrow(); expect(upstream).toHaveBeenCalledOnce(); expect(release).toHaveBeenCalledOnce(); expect(save).not.toHaveBeenCalled();
  });
  it("keeps Deploy Responses native rather than converting another operation", async () => {
    const upstream = vi.fn(async (_input: unknown, _init?: RequestInit) => Response.json({ id: "resp-a", model: "deepseek-real", output: [] })); vi.stubGlobal("fetch", upstream);
    const response = await handleGateway(new Request("https://gateway.invalid/v1/responses", { method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: "claude-opus-5-5", input: "Hi", store: true }) }), "v1/responses");
    expect((await response.json()).model).toBe("claude-opus-5-5");
    expect(String(upstream.mock.calls[0]?.[0])).toBe("https://api.deploy.com/api/v1/responses");
    expect(JSON.parse(String(upstream.mock.calls[0]?.[1]?.body))).toHaveProperty("store", true);
  });
});
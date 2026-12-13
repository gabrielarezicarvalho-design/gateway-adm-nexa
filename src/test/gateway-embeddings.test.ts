import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { authorize, save, state, logs } = vi.hoisted(() => ({
  authorize: vi.fn(), save: vi.fn(), state: { plan: "tokens" },
  logs: { start: vi.fn(async () => "log-a"), finish: vi.fn(async () => undefined) },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorize }) }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: save }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: logs.start, finishRequestLog: logs.finish }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    if (table === "api_keys") return { select() { return this; }, eq() { return this; }, single: async () => ({ data: { plan_code: state.plan, name: "Test" }, error: null }) };
    const data = table === "connections"
      ? [{ id: "a", name: "Provider", base_url: "https://provider.invalid/v1", api_key: "private-test", models: ["native-embedding", "reserve-embedding"] }]
      : [{ id: "combo-a", name: "embeddings-test", enabled: true, members: [{ connection_id: "a", model: "native-embedding" }, { connection_id: "a", model: "reserve-embedding" }] }];
    return Object.assign(Promise.resolve({ data, error: null }), { select() { return this; }, eq() { return this; }, order() { return this; } });
  },
} }));
import { handleGateway } from "@/lib/gateway-proxy.server";
const payload = { model: "embeddings-test", input: "Documento para busca", dimensions: 2, encoding_format: "float" };
const result = { object: "list", model: "native-embedding", data: [{ object: "embedding", index: 0, embedding: [0.1, -0.2] }], usage: { prompt_tokens: 5, total_tokens: 5 } };
const call = (body: unknown = payload, key = `sk-nx-${"a".repeat(48)}`) => handleGateway(new Request("https://gateway.invalid/api/public/v1/embeddings", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }), "v1/embeddings");
describe("public embeddings gateway", () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.clearAllMocks(); upstream.mockReset();
    vi.stubGlobal("crypto", webcrypto); vi.stubGlobal("fetch", upstream);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    state.plan = "tokens";
    authorize.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [] } });
    save.mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("forwards native embeddings, masks member name and charges five real input tokens once", async () => {
    upstream.mockResolvedValue(Response.json(result));
    expect(await (await call()).json()).toEqual({ ...result, model: "embeddings-test" });
    const invocation = upstream.mock.calls[0];
    if (!invocation) throw new Error("Missing upstream request");
    expect(String(invocation[0])).toBe("https://provider.invalid/v1/embeddings");
    expect(JSON.parse(String(invocation[1]?.body))).toEqual({ ...payload, model: "native-embedding" });
    expect(authorize).toHaveBeenCalledWith("authorize_gateway_request", expect.objectContaining({ p_scope: "embeddings", p_model: "embeddings-test" }));
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 5, output: 0, total: 5 }, "key-a", "embeddings-test");
    expect(logs.finish).toHaveBeenCalledExactlyOnceWith("log-a", expect.any(Number), 200, expect.objectContaining({ input_tokens: 5, output_tokens: null }), 200);
  });
  it("preserves usage above two megabytes", async () => {
    upstream.mockResolvedValue(Response.json({ ...result, padding: "x".repeat(2_100_000) }));
    expect((await call()).status).toBe(200);
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 5, output: 0, total: 5 }, "key-a", "embeddings-test");
  });
  it.each([401, 403, 429])("preserves key, scope, balance and RPM refusal %s", async (status) => {
    authorize.mockResolvedValue({ error: null, data: { status, message: "Acesso negado" } });
    expect((await call()).status).toBe(status); expect(upstream).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
  });
  it("blocks plans without the combo", async () => {
    state.plan = "cc_monthly_pro";
    expect((await call()).status).toBe(403); expect(upstream).not.toHaveBeenCalled();
  });
  it("blocks individual provider model IDs", async () => {
    expect((await call({ ...payload, model: "native-embedding" })).status).toBe(403); expect(upstream).not.toHaveBeenCalled();
  });
  it("rejects incomplete inputs and invalid keys before authorization", async () => {
    expect((await call({ model: "embeddings-test" })).status).toBe(400);
    expect((await call(payload, "invalid")).status).toBe(401);
    expect(authorize).not.toHaveBeenCalled(); expect(upstream).not.toHaveBeenCalled();
  });
  it("falls back without charging rejected providers or exposing their error", async () => {
    upstream.mockResolvedValueOnce(new Response("private-test", { status: 404 })).mockResolvedValueOnce(Response.json({ ...result, model: "reserve-embedding" }));
    expect(await (await call()).json()).toEqual({ ...result, model: "embeddings-test" });
    expect(upstream).toHaveBeenCalledTimes(2); expect(save).toHaveBeenCalledTimes(1);
  });
  it("rejects malformed successes instead of returning chat content as vectors", async () => {
    upstream.mockImplementation(async () => Response.json({ choices: [{ message: { content: "not a vector" } }] }));
    expect((await call()).status).toBe(502); expect(save).not.toHaveBeenCalled(); expect(logs.finish).toHaveBeenCalledTimes(2);
  });
  it("does not invent usage when it is missing", async () => {
    const { usage: _usage, ...withoutUsage } = result;
    upstream.mockResolvedValue(Response.json(withoutUsage));
    expect((await call()).status).toBe(200);
    expect(save).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 0, output: 0, total: 0 }, "key-a", "embeddings-test");
  });
});

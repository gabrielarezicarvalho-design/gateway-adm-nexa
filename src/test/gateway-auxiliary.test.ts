// @vitest-environment node
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const { authorize, save, release, state } = vi.hoisted(() => ({ authorize: vi.fn(), save: vi.fn(), release: vi.fn(), state: { plan: "tokens" } }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorize }) }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: save }));
vi.mock("@/lib/request-slot.server", () => ({ releaseRequestSlot: release }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    if (table === "api_keys") return { select() { return this; }, eq() { return this; }, single: async () => ({ data: { plan_code: state.plan, name: "Test" }, error: null }) };
    const data = table === "connections" ? [{ id: "a", name: "Provider", base_url: "https://provider.invalid/v1", api_key: "never-expose", models: ["native-service"] }]
      : [{ id: "combo-a", name: "service-combo", enabled: true, members: [{ connection_id: "a", model: "native-service" }] }];
    return Object.assign(Promise.resolve({ data, error: null }), { select() { return this; }, eq() { return this; }, order() { return this; } });
  },
} }));
import { handleGateway } from "@/lib/gateway-proxy.server";
import { AUXILIARY_UNAVAILABLE } from "@/lib/auxiliary-services";
const key = `sk-nx-${"a".repeat(48)}`;
const cases = [
  { path: "v1/search", scope: "web", body: { model: "service-combo", query: "novidades" } },
  { path: "v1/web/fetch", scope: "web", body: { model: "service-combo", url: "https://example.com" } },
  { path: "v1/images/generations", scope: "images", body: { model: "service-combo", prompt: "cidade" } },
  { path: "v1/audio/speech", scope: "audio", body: { model: "service-combo", input: "Olá" } },
];
const call = (path: string, body: unknown, credential = key) => handleGateway(new Request(`https://gateway.invalid/api/public/${path}`, { method: "POST", headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }), path);
describe("auxiliary service authorization and billing gate", () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.clearAllMocks(); vi.stubGlobal("crypto", webcrypto); vi.stubGlobal("fetch", upstream);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test"); state.plan = "tokens";
    authorize.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [], lease_id: "lease-a" } });
    release.mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it.each(cases)("authenticates $path without invoking or charging an unreleased service", async ({ path, scope, body }) => {
    const response = await call(path, body);
    expect(response.status).toBe(503); expect((await response.json()).error.message).toBe(AUXILIARY_UNAVAILABLE);
    expect(authorize).toHaveBeenCalledWith("authorize_gateway_request", expect.objectContaining({ p_scope: scope, p_model: "service-combo", p_acquire_slot: true }));
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a"); expect(upstream).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
  });
  it("authenticates multipart transcription and releases its concurrency lease", async () => {
    const form = new FormData(); form.set("model", "service-combo"); form.set("file", new Blob([new Uint8Array(2048)], { type: "audio/wav" }), "recording.wav");
    const response = await handleGateway(new Request("https://gateway.invalid/api/public/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form }), "v1/audio/transcriptions");
    expect(response.status).toBe(503); expect(authorize).toHaveBeenCalledWith("authorize_gateway_request", expect.objectContaining({ p_scope: "audio", p_model: "service-combo" }));
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a"); expect(upstream).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
  });
  it.each([401, 403, 429])("preserves authorization refusal %s", async (status) => {
    authorize.mockResolvedValue({ error: null, data: { status, message: "Acesso negado" } });
    expect((await call("v1/search", { model: "service-combo", query: "q" })).status).toBe(status); expect(upstream).not.toHaveBeenCalled();
  });
  it("blocks individual provider models and plans without the combo", async () => {
    expect((await call("v1/search", { model: "native-service", query: "q" })).status).toBe(403);
    state.plan = "cc_monthly_pro";
    expect((await call("v1/search", { model: "service-combo", query: "q" })).status).toBe(403); expect(upstream).not.toHaveBeenCalled();
  });
  it("rejects invalid credentials and malformed content before authorization", async () => {
    expect((await call("v1/search", { model: "service-combo", query: "q" }, "invalid")).status).toBe(401);
    expect((await call("v1/search", { model: "service-combo" })).status).toBe(400); expect(authorize).not.toHaveBeenCalled();
  });
});
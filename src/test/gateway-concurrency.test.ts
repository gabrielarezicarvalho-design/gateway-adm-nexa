import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authorization, post, release, state } = vi.hoisted(() => ({
  authorization: vi.fn(), post: vi.fn(), release: vi.fn(async () => undefined), state: { plan: "tokens" },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/chat-route", () => ({ postChat: post, keepOpenAIChunks: (body: ReadableStream<Uint8Array>) => body }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: vi.fn(async () => null), finishRequestLog: vi.fn(async () => undefined) }));
vi.mock("@/lib/request-slot.server", () => ({ releaseRequestSlot: release }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: vi.fn(),
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; }, eq() { return this; },
        single: async () => ({ data: { plan_code: state.plan, name: "Nader Habid" }, error: null }),
      };
      const data = table === "connections"
        ? [{ id: "a", name: "Provider", base_url: "https://provider.invalid/v1", api_key: "provider", models: ["native"] }]
        : ["claude-haiku-5-5", "claude-fable-5-2"].map((name) => ({ id: name, name, enabled: true, members: [{ connection_id: "a", model: "native" }] }));
      return Object.assign(Promise.resolve({ data, error: null }), { select() { return this; }, eq() { return this; }, order() { return this; } });
    },
  },
}));
import { handleGateway } from "@/lib/gateway-proxy.server";

function request(path: string, model = "claude-haiku-5-5") {
  return new Request(`https://gateway.invalid/${path}`, {
    method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, stream: false, ...(path === "v1/responses" ? { input: "Oi" } : { messages: [{ role: "user", content: "Oi" }] }) }),
  });
}

describe("vaga simultânea da chave", () => {
  const upstream = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("fetch", upstream);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    state.plan = "tokens";
    authorization.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [], lease_id: "lease-a" } });
    post.mockResolvedValue(Response.json({ choices: [] }));
    upstream.mockResolvedValue(Response.json({ choices: [] }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("uma recusa 429 da autorização não chama o fornecedor nem libera uma vaga inexistente", async () => {
    authorization.mockResolvedValue({ error: null, data: { status: 429, message: "Limite de 5 requisições simultâneas atingido." } });
    const response = await handleGateway(request("v1/chat/completions"), "v1/chat/completions");
    expect(response.status).toBe(429);
    expect(post).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  it.each(["v1/chat/completions", "v1/responses", "v1/messages/count_tokens"])("%s mantém a vaga até o corpo terminar", async (path) => {
    const response = await handleGateway(request(path), path);
    expect(response.status).toBe(200);
    expect(release).not.toHaveBeenCalled();
    await response.text();
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a");
  });

  it("Messages sem streaming libera depois da resposta JSON válida", async () => {
    upstream.mockResolvedValue(Response.json({ type: "message", content: [], usage: { input_tokens: 2, output_tokens: 1 } }));
    const response = await handleGateway(request("v1/messages"), "v1/messages");
    expect(response.status).toBe(200);
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a");
  });

  it("cancelamento da transmissão libera a vaga uma vez", async () => {
    post.mockResolvedValue(new Response(new ReadableStream({ pull() {} }), { headers: { "Content-Type": "text/event-stream" } }));
    const response = await handleGateway(request("v1/chat/completions"), "v1/chat/completions");
    await response.body?.cancel();
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a");
  });

  it("modelo fora do plano libera sem chamar o fornecedor", async () => {
    state.plan = "cc_monthly_pro";
    const response = await handleGateway(request("v1/chat/completions", "claude-fable-5-2"), "v1/chat/completions");
    expect(response.status).toBe(403);
    expect(post).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a");
  });

  it("falha final do fornecedor também libera a vaga", async () => {
    post.mockResolvedValue(new Response("indisponível", { status: 500 }));
    const response = await handleGateway(request("v1/chat/completions"), "v1/chat/completions");
    expect(response.status).toBe(500);
    expect(release).toHaveBeenCalledExactlyOnceWith("lease-a", "key-a");
  });
});

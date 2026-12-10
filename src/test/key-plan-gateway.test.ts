import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authorization, post, state } = vi.hoisted(() => ({
  authorization: vi.fn(), post: vi.fn(), state: { plan: "cc_monthly_pro", failure: false, enabled: true },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/chat-route", () => ({ postChat: post, keepOpenAIChunks: (body: ReadableStream<Uint8Array>) => body }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; }, eq() { return this; },
        single: async () => ({ data: state.failure ? null : { plan_code: state.plan }, error: state.failure ? "falha" : null }),
      };
      const data = table === "connections" ? [{ id: "a", base_url: "https://provider.invalid/v1", api_key: "test", models: ["native"] }] : ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5", "gpt-6-astra"].map((name) => ({ id: name, name, enabled: state.enabled, members: [{ connection_id: "a", model: "native" }] }));
      return Object.assign(Promise.resolve({ data, error: null }), { select() { return this; }, eq() { return this; }, order() { return this; } });
    },
  },
}));
import { handleGateway } from "@/lib/gateway-proxy.server";

function request(path: string, model?: string, stream = false) {
  return new Request(`https://gateway.invalid/${path}`, {
    method: model ? "POST" : "GET", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
    ...(model ? { body: JSON.stringify({ model, stream, messages: [{ role: "user", content: "Oi" }] }) } : {}),
  });
}

describe("Plano aplicado à descoberta e às chamadas diretas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    authorization.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: [] } });
    state.plan = "cc_monthly_pro"; state.failure = false; state.enabled = true;
    post.mockResolvedValue(Response.json({ choices: [] }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("Pro lista só Haiku e Sonnet, não Opus ou GPT", async () => {
    const response = await handleGateway(request("v1/models"), "v1/models");
    expect(response.status).toBe(200);
    expect((await response.json()).data.map((model: { id: string }) => model.id)).toEqual(["claude-haiku-5-5", "claude-sonnet-5-5"]);
  });
  it.each(["v1/chat/completions", "v1/messages", "v1/messages/count_tokens"])("%s recusa modelo fora do plano antes de chamar o fornecedor", async (path) => {
    const response = await handleGateway(request(path, "claude-opus-5-5", true), path);
    expect(response.status).toBe(403);
    expect(post).not.toHaveBeenCalled();
  });
  it("Pro permite chamada ao Haiku", async () => {
    const response = await handleGateway(request("v1/chat/completions", "claude-haiku-5-5"), "v1/chat/completions");
    expect(response.status).toBe(200);
    expect(post).toHaveBeenCalledOnce();
  });
  it("A próxima chamada observa a troca de Pro para Max sem reutilizar o plano anterior", async () => {
    expect((await handleGateway(request("v1/chat/completions", "claude-opus-5-5"), "v1/chat/completions")).status).toBe(403);
    state.plan = "cc_monthly_max";
    expect((await handleGateway(request("v1/chat/completions", "claude-opus-5-5"), "v1/chat/completions")).status).toBe(200);
    expect(post).toHaveBeenCalledOnce();
  });
  it.each(["v1/chat/completions", "v1/messages", "v1/messages/count_tokens"])("%s respeita a recusa da franquia diária antes de chamar o fornecedor", async (path) => {
    authorization.mockResolvedValue({ error: null, data: { status: 429, message: "Franquia diária esgotada." } });
    const response = await handleGateway(request(path, "claude-haiku-5-5"), path);
    expect(response.status).toBe(429);
    expect(post).not.toHaveBeenCalled();
  });
  it("Tokens preserva a lista completa de combos ativos", async () => {
    state.plan = "tokens";
    const response = await handleGateway(request("v1/models"), "v1/models");
    expect((await response.json()).data.map((model: { id: string }) => model.id)).toContain("claude-opus-5-5");
  });
  it("Restrições manuais da chave continuam filtrando o catálogo", async () => {
    authorization.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a", allowed_models: ["claude-sonnet-5-5"] } });
    const response = await handleGateway(request("v1/models"), "v1/models");
    expect((await response.json()).data.map((model: { id: string }) => model.id)).toEqual(["claude-sonnet-5-5"]);
  });
  it("Plano sem modelos ativos devolve catálogo vazio, nunca todos", async () => {
    state.enabled = false;
    const response = await handleGateway(request("v1/models"), "v1/models");
    expect((await response.json()).data).toEqual([]);
  });
  it("Falha ao consultar o plano não permite inferência", async () => {
    state.failure = true;
    const response = await handleGateway(request("v1/chat/completions", "claude-haiku-5-5"), "v1/chat/completions");
    expect(response.status).toBe(503);
    expect(post).not.toHaveBeenCalled();
  });
});
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { record, post, authorization } = vi.hoisted(() => ({ record: vi.fn(), post: vi.fn(), authorization: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: record }));
vi.mock("@/lib/chat-route", () => ({ postChat: post, keepOpenAIChunks: (body: ReadableStream<Uint8Array>) => body }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; }, eq() { return this; },
        single: async () => ({ data: { plan_code: "tokens" }, error: null }),
      };
      const data = table === "connections" ? [
        { id: "a", base_url: "https://provider.invalid/v1", api_key: "test", models: ["first", "second"] },
      ] : [
        { id: "combo", name: "claude-opus-5-5", enabled: true, members: [{ connection_id: "a", model: "first" }, { connection_id: "a", model: "second" }] },
      ];
      return Object.assign(Promise.resolve({ data, error: null }), {
        select() { return this; }, eq() { return this; }, order() { return this; },
      });
    },
  },
}));
import { handleGateway } from "@/lib/gateway-proxy.server";

function request(path: string, stream = false) {
  return new Request(`https://gateway.invalid/${path}`, {
    method: "POST", headers: { "x-api-key": `sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-opus-5-5", stream, messages: [{ role: "user", content: "Oi" }] }),
  });
}

describe("captura de estatísticas no gateway", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    authorization.mockResolvedValue({ error: null, data: { status: 200, id: "key-a", user_id: "owner-a" } });
    record.mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("grava uma vez o combo solicitado quando um membro posterior responde", async () => {
    post.mockResolvedValueOnce(new Response("recusado", { status: 400 })).mockResolvedValueOnce(Response.json({ usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 } }));
    const response = await handleGateway(request("v1/chat/completions"), "v1/chat/completions");
    await response.text();
    expect(post).toHaveBeenCalledTimes(2);
    expect(record).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 12, output: 8, total: 20 }, "key-a", "claude-opus-5-5");
  });
  it("grava uma vez após finalizar o streaming, não por evento", async () => {
    const raw = 'data: {"usage":{"prompt_tokens":12,"completion_tokens":8,"total_tokens":20}}\n\ndata: {"usage":{"prompt_tokens":12,"completion_tokens":8,"total_tokens":20}}\n\ndata: [DONE]\n\n';
    post.mockResolvedValue(new Response(raw, { headers: { "Content-Type": "text/event-stream" } }));
    const response = await handleGateway(request("v1/chat/completions", true), "v1/chat/completions");
    expect(await response.text()).toBe(raw);
    expect(record).toHaveBeenCalledExactlyOnceWith("owner-a", { input: 12, output: 8, total: 20 }, "key-a", "claude-opus-5-5");
  });
  it("count_tokens não grava consumo nem estatísticas por modelo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ usage: { input_tokens: 20 }, input_tokens: 20 })));
    const response = await handleGateway(request("v1/messages/count_tokens"), "v1/messages/count_tokens");
    await response.text();
    expect(record).not.toHaveBeenCalled();
  });
});
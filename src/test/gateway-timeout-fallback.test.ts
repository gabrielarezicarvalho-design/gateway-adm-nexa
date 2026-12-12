import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COMBO_MEMBER_TIMEOUT_MS } from "@/lib/combos";

const { authorization, post, release, logs } = vi.hoisted(() => ({
  authorization: vi.fn(),
  post: vi.fn(),
  release: vi.fn(async () => undefined),
  logs: { start: vi.fn(async () => "log-a"), finish: vi.fn(async () => undefined) },
}));

vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: authorization }) }));
vi.mock("@/lib/chat-route", () => ({ postChat: post, keepOpenAIChunks: (body: ReadableStream<Uint8Array>) => body }));
vi.mock("@/lib/token-usage.server", () => ({ recordTokenUsage: vi.fn(async () => undefined) }));
vi.mock("@/lib/request-log.server", () => ({ startRequestLog: logs.start, finishRequestLog: logs.finish }));
vi.mock("@/lib/request-slot.server", () => ({ releaseRequestSlot: release }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      if (table === "api_keys") return {
        select() { return this; },
        eq() { return this; },
        single: async () => ({ data: { plan_code: "tokens", name: "Cliente teste" }, error: null }),
      };
      const data = table === "connections"
        ? [{ id: "connection-a", name: "Fornecedor teste", base_url: "https://provider.invalid/v1", api_key: "provider-test", models: ["first", "second"] }]
        : [{
            id: "combo-a",
            name: "claude-opus-5-5",
            enabled: true,
            rotate: false,
            members: [
              { connection_id: "connection-a", model: "first" },
              { connection_id: "connection-a", model: "second" },
            ],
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

function callGateway() {
  return handleGateway(new Request("https://gateway.invalid/api/public/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer sk-nx-${"a".repeat(48)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-opus-5-5",
      stream: false,
      messages: [{ role: "user", content: "Oi" }],
    }),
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
    vi.useFakeTimers();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("SUPABASE_URL", "https://database.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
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
});

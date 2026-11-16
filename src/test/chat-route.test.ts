import { describe, expect, it } from "vitest";
import { postChat } from "@/lib/chat-route";

const fake = (map: Record<string, number>) => {
  const calls: string[] = [];
  const f = (async (url: string) => { calls.push(url); return new Response("{}", { status: map[url] ?? 500 }); }) as unknown as typeof fetch;
  return { f, calls };
};

describe("postChat", () => {
  it("uses /chat/ when the standard path answers 400", async () => {
    const { f, calls } = fake({ "https://x/v1/chat/completions": 400, "https://x/v1/chat/": 200 });
    const r = await postChat("https://x/v1/", { method: "POST" }, f);
    expect(r.status).toBe(200);
    expect(calls).toEqual(["https://x/v1/chat/completions", "https://x/v1/chat/"]);
  });
  it("does not retry on other errors", async () => {
    const { f, calls } = fake({ "https://x/v1/chat/completions": 401 });
    expect((await postChat("https://x/v1", {}, f)).status).toBe(401);
    expect(calls.length).toBe(1);
  });
  it("keeps the original 400 when the alternate path also fails", async () => {
    const { f } = fake({ "https://x/v1/chat/completions": 400, "https://x/v1/chat/": 404 });
    expect((await postChat("https://x/v1", {}, f)).status).toBe(400);
  });
});

describe("keepOpenAIChunks", () => {
  it("drops the trailing free_ai_usage event but keeps chunks and [DONE]", async () => {
    const raw = 'data: {"choices":[{"delta":{"content":"Oi"}}]}\n\ndata: {"free_ai_usage":{"tokens_charged":77}}\n\ndata: [DONE]\n\n';
    const { keepOpenAIChunks } = await import("@/lib/chat-route");
    const out = await new Response(keepOpenAIChunks(new Response(raw).body!)).text();
    expect(out).toBe('data: {"choices":[{"delta":{"content":"Oi"}}]}\n\ndata: [DONE]\n\n');
  });
});

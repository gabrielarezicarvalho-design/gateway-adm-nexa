import { describe, expect, it } from "vitest";
import { extractTokenUsage, observeTokenUsage } from "@/lib/token-usage";

describe("token consumption", () => {
  it("counts actual OpenAI input and output", () => {
    expect(extractTokenUsage({ usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 } })).toEqual({ input: 12, output: 8, total: 20 });
  });
  it("includes Anthropic cache tokens in input", () => {
    expect(extractTokenUsage({ usage: { input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 3, cache_read_input_tokens: 2 } })).toEqual({ input: 15, output: 5, total: 20 });
  });
  it("never estimates missing usage", () => {
    expect(extractTokenUsage({ choices: [{ message: { content: "Oi" } }] })).toEqual({ input: 0, output: 0, total: 0 });
  });
  it("captures native Responses completed usage exactly once without changing SSE", async () => {
    const raw = 'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"Oi"}\n\nevent: response.completed\ndata: {"type":"response.completed","response":{"usage":{"input_tokens":12,"output_tokens":8,"total_tokens":20}}}\n\n';
    const body = new Response(raw).body;
    if (!body) throw new Error("Missing body");
    const saved: unknown[] = [];
    expect(await new Response(observeTokenUsage(body, true, async (usage) => { saved.push(usage); })).text()).toBe(raw);
    expect(saved).toEqual([{ input: 12, output: 8, total: 20 }]);
  });
  it("preserves streamed bytes and merges start/delta usage without double counting", async () => {
    const raw = 'data: {"message":{"usage":{"input_tokens":12,"output_tokens":0}}}\n\ndata: {"usage":{"output_tokens":8}}\n\ndata: {"usage":{"output_tokens":8}}\n\n';
    const body = new Response(raw).body;
    if (!body) throw new Error("Missing body");
    const saved: unknown[] = [];
    const result = await new Response(observeTokenUsage(body, true, async (usage) => { saved.push(usage); })).text();
    expect(result).toBe(raw);
    expect(saved).toEqual([{ input: 12, output: 8, total: 20 }]);
  });
  it("records non-streaming JSON", async () => {
    const body = new Response('{"usage":{"prompt_tokens":3,"completion_tokens":4,"total_tokens":7}}').body;
    if (!body) throw new Error("Missing body");
    const saved: unknown[] = [];
    await new Response(observeTokenUsage(body, false, async (usage) => { saved.push(usage); })).text();
    expect(saved).toEqual([{ input: 3, output: 4, total: 7 }]);
  });
  it("captures Free.ai charged total", () => {
    expect(extractTokenUsage({ free_ai_usage: { tokens_charged: 77 } })).toEqual({ input: 0, output: 0, total: 77 });
  });
});
import { describe, expect, it } from "vitest";
import { deployRequest, deployMessage, deployStream, deployChatUrl, isDeploy } from "@/lib/deploy-protocol";
import { observeTokenUsage } from "@/lib/token-usage";

const model = "claude-opus-5-5";
const reply = { id: "chat-1", model: "deepseek-ai/deepseek-v4.1-flash-1017", choices: [{ message: { role: "assistant", content: "Olá" }, finish_reason: "stop" }], usage: { prompt_tokens: 23, completion_tokens: 7, total_tokens: 30 } };
const stream = (text: string) => new ReadableStream<Uint8Array>({ start(c) { const bytes = new TextEncoder().encode(text); for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3)); c.close(); } });
const sse = (value: unknown) => `data: ${JSON.stringify(value)}\r\n\r\n`;
const frames = (text: string): Record<string, unknown>[] => text.split("\n").filter((line) => line.startsWith("data: {")).map((line) => JSON.parse(line.slice(6)) as Record<string, unknown>);

describe("Deploy-only protocol conversion", () => {
  it("matches the exact HTTPS Deploy host, never a provider's name or a similar host", () => {
    expect(isDeploy("https://api.deploy.com/api/v1")).toBe(true);
    for (const base of ["https://other.example/api/v1", "https://api.deploy.com.evil.test/api/v1", "http://api.deploy.com/api/v1"]) expect(isDeploy(base)).toBe(false);
  });
  it("normalizes both documented base URLs to the one Chat Completions endpoint", () => {
    expect(deployChatUrl("https://api.deploy.com/api/v1/")).toBe("https://api.deploy.com/api/v1/chat/completions");
    expect(deployChatUrl("https://api.deploy.com/api")).toBe("https://api.deploy.com/api/v1/chat/completions");
  });
  it("uses the saved member model, maps tools and results, and removes incompatible fields", () => {
    const input = { model: "deepseek-ai/deepseek-v4.1-flash-1017", max_tokens: 80, store: true, system: "Be concise", thinking: { type: "enabled" }, stop_sequences: ["END"],
      messages: [{ role: "assistant", content: [{ type: "tool_use", id: "call-1", name: "read", input: { path: "a" } }] }, { role: "user", content: [{ type: "tool_result", tool_use_id: "call-1", content: "file" }, { type: "text", text: "Continue" }] }],
      tools: [{ name: "read", input_schema: { type: "object" } }], tool_choice: { type: "tool", name: "read", disable_parallel_tool_use: true } };
    const result = deployRequest(input, true);
    expect(result).toMatchObject({ model: input.model, max_tokens: 80, stream: false, stop: ["END"], parallel_tool_calls: false, tool_choice: { type: "function", function: { name: "read" } } });
    expect(result["messages"]).toEqual([{ role: "system", content: "Be concise" }, { role: "assistant", content: null, tool_calls: [{ id: "call-1", type: "function", function: { name: "read", arguments: '{"path":"a"}' } }] }, { role: "tool", tool_call_id: "call-1", content: "file" }, { role: "user", content: [{ type: "text", text: "Continue" }] }]);
    expect(result).not.toHaveProperty("store"); expect(result).not.toHaveProperty("thinking");
    expect(input.store).toBe(true);
  });
  it("maps images and requests real stream usage", () => {
    expect(deployRequest({ model, stream: true, messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/png", data: "YWJj" } }] }] }, true)).toMatchObject({ stream_options: { include_usage: true }, messages: [{ content: [{ type: "image_url", image_url: { url: "data:image/png;base64,YWJj" } }] }] });
  });
  it("strips store on OpenAI input without changing native tools", () => {
    const result = deployRequest({ model, store: true, stream: true, tools: [{ type: "function", function: { name: "read" } }] }, false);
    expect(result).not.toHaveProperty("store"); expect(result["tools"]).toEqual([{ type: "function", function: { name: "read" } }]); expect(result["stream_options"]).toEqual({ include_usage: true });
  });
  it("returns the public combo name and only actual reported usage in JSON", () => {
    expect(deployMessage(reply, model)).toMatchObject({ model, type: "message", content: [{ type: "text", text: "Olá" }], stop_reason: "end_turn", usage: { input_tokens: 23, output_tokens: 7 } });
    expect(() => deployMessage({ ...reply, usage: undefined }, model)).toThrow();
  });
  it("returns tool calls with their original IDs and JSON input", () => {
    const raw = { ...reply, choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "call-1", function: { name: "read", arguments: '{"path":"a"}' } }] }, finish_reason: "tool_calls" }] };
    expect(deployMessage(raw, model)).toMatchObject({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "call-1", name: "read", input: { path: "a" } }] });
  });
  it("converts split UTF8/CRLF frames and waits for trailing real usage before message_stop", async () => {
    const text = sse({ id: "chat-1", choices: [{ delta: { content: "Olá" }, finish_reason: null }] }) + sse({ choices: [{ delta: {}, finish_reason: "stop" }] }) + sse({ choices: [], usage: reply.usage }) + "data: [DONE]\r\n\r\n";
    const saved: unknown[] = [];
    const output = await new Response(deployStream(observeTokenUsage(stream(text), true, async (u) => { saved.push(u); }), model, true)).text();
    const events = frames(output);
    expect(events.find((e) => e["type"] === "content_block_delta")).toMatchObject({ delta: { text: "Olá" } });
    expect(events.find((e) => e["type"] === "message_start")).toMatchObject({ message: { model } });
    expect(events.at(-2)).toMatchObject({ type: "message_delta", usage: { input_tokens: 23, output_tokens: 7 }, delta: { stop_reason: "end_turn" } });
    expect(events.at(-1)?.["type"]).toBe("message_stop"); expect(saved).toEqual([{ input: 23, output: 7, total: 30 }]);
  });
  it("streams parallel tool arguments without losing call IDs or deltas", async () => {
    const text = sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call-a", function: { name: "read", arguments: '{"p":' } }, { index: 1, id: "call-b", function: { name: "write", arguments: "{}" } }] } }] }) + sse({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"a"}' } }] }, finish_reason: "tool_calls" }] }) + sse({ choices: [], usage: reply.usage });
    const events = frames(await new Response(deployStream(stream(text), model, true)).text());
    expect(events.filter((e) => e["type"] === "content_block_start")).toMatchObject([{ index: 0, content_block: { id: "call-a", name: "read" } }, { index: 1, content_block: { id: "call-b", name: "write" } }]);
    const deltas = events.filter((e) => e["type"] === "content_block_delta" && e["index"] === 0).map((e) => (e["delta"] as Record<string, unknown>)["partial_json"]).join("");
    expect(JSON.parse(deltas)).toEqual({ p: "a" }); expect(events.at(-2)).toMatchObject({ delta: { stop_reason: "tool_use" } });
  });
  it("preserves native OpenAI chunks, tools and trailing usage while rewriting only model", async () => {
    const chunk = { model: "deepseek", choices: [{ delta: { tool_calls: [{ index: 0, id: "call-a", function: { name: "read", arguments: "{}" } }] } }] };
    const events = frames(await new Response(deployStream(stream(sse(chunk) + sse({ choices: [], usage: reply.usage }) + "data: [DONE]\n\n"), model, false)).text());
    expect(events[0]).toEqual({ ...chunk, model }); expect(events[1]).toMatchObject({ model, usage: reply.usage });
  });
  it("assembles split tool names and IDs before publishing the content block", async () => {
    const text = sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call-", function: { name: "re", arguments: "" } }] } }] }) + sse({ choices: [{ delta: { tool_calls: [{ index: 0, id: "a", function: { name: "ad", arguments: "{}" } }] }, finish_reason: "tool_calls" }] }) + sse({ choices: [], usage: reply.usage });
    const events = frames(await new Response(deployStream(stream(text), model, true)).text());
    expect(events.find((e) => e["type"] === "content_block_start")).toMatchObject({ content_block: { id: "call-a", name: "read" } });
  });
  it("fails incomplete streams instead of inventing usage or successful endings", async () => {
    await expect(new Response(deployStream(stream(sse({ choices: [{ delta: { content: "Hi" }, finish_reason: "stop" }] }) + "data: [DONE]\n\n"), model, true)).text()).rejects.toThrow();
  });
  it("propagates cancellation to the upstream stream", async () => {
    let cancelled = false;
    const source = new ReadableStream<Uint8Array>({ pull(c) { c.enqueue(new TextEncoder().encode(sse({ choices: [{ delta: { content: "Hi" } }] }))); }, cancel() { cancelled = true; } });
    const reader = deployStream(source, model, true).getReader(); await reader.read(); await reader.cancel();
    expect(cancelled).toBe(true);
  });
});
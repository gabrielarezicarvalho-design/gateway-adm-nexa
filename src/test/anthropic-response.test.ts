import { describe, expect, it } from "vitest";
import { anthropicRequestBody, parseAnthropicMessage } from "@/lib/anthropic-response";

describe("Claude model validation transport", () => {
  const message = { id: "msg_test", type: "message", role: "assistant", model: "claude-fable-5.2", content: [], stop_reason: "end_turn", usage: { input_tokens: 20, output_tokens: 0 } };

  it("explicitly requests JSON when the validation omits stream", () => {
    const body = { model: "claude-fable-5.2", max_tokens: 1, tools: [{ name: "read" }] };
    expect(anthropicRequestBody(body)).toEqual({ ...body, stream: false });
  });
  it("preserves streaming and native tool parameters", () => {
    const body = { stream: true, tools: [{ name: "read" }], thinking: { type: "enabled" } };
    expect(anthropicRequestBody(body)).toEqual(body);
  });
  it("reads the actual provider usage from JSON with a stray SSE terminator", () => {
    expect(parseAnthropicMessage(JSON.stringify(message) + "data: [DONE]\n\n")).toEqual(message);
  });
  it("preserves valid native JSON without changes", () => {
    expect(parseAnthropicMessage(JSON.stringify(message))).toEqual(message);
  });
  it("rejects missing usage rather than inventing token counts", () => {
    expect(() => parseAnthropicMessage(JSON.stringify({ ...message, usage: undefined }))).toThrow();
  });
  it("rejects OpenAI responses instead of converting protocols", () => {
    expect(() => parseAnthropicMessage(JSON.stringify({ choices: [], usage: { prompt_tokens: 20 } }))).toThrow();
  });
});
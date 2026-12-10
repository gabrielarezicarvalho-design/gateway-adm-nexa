import { describe, expect, it } from "vitest";
import { clientApiRequest } from "@/lib/client-api-request";

describe("Native public application API tests", () => {
  it("Codex uses Responses input and max_output_tokens", () => {
    expect(clientApiRequest("codex", "gpt-6-astra", 32, "Olá")).toEqual({
      endpoint: "responses", body: { model: "gpt-6-astra", max_output_tokens: 32, stream: false, input: "Olá" },
    });
  });
  it("Claude retains native Anthropic messages and max_tokens", () => {
    expect(clientApiRequest("claude", "claude-fable-5-2", 32, "Olá")).toEqual({
      endpoint: "messages", body: { model: "claude-fable-5-2", max_tokens: 32, stream: false, messages: [{ role: "user", content: "Olá" }] },
    });
  });
});
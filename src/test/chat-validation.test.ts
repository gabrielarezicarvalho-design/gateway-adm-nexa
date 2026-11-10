import { describe, it, expect } from "vitest";
import { convertToModelMessages } from "ai";
import { canTestModel, chatRequestSchema, validateChatMessages } from "@/lib/chat-validation";

describe("chat model selection", () => {
  it("allows only a selected model available in the active connection", () => {
    expect(canTestModel({ enabled: true, models: ["claude-opus-5-5"] }, "claude-opus-5-5")).toBe(
      true,
    );
    expect(canTestModel({ enabled: true, models: ["claude-opus-5-5"] }, "ag/claude-opus-5-5")).toBe(
      false,
    );
    expect(canTestModel({ enabled: false, models: ["claude-opus-5-5"] }, "claude-opus-5-5")).toBe(
      false,
    );
  });

  it("allows different models in the same conversation with streamed reply history", async () => {
    const connection = { enabled: true, models: ["claude-fable-5-1", "claude-fable-5-2"] };
    const threadId = "5ef74818-8875-43d7-94ad-f432ef29710a";
    const messages = [
      { id: "user-1", role: "user", parts: [{ type: "text", text: "Responda somente: OK" }] },
      { id: "reply-1", role: "assistant", parts: [{ type: "step-start" }, { type: "text", text: "OK" }] },
      { id: "user-2", role: "user", parts: [{ type: "text", text: "Responda somente: OK 2" }] },
    ];
    for (const model of connection.models) {
      const request = chatRequestSchema.parse({
        threadId,
        connectionId: "239f531e-4600-46bd-8907-41a8a5a6f131",
        model,
        messages,
      });
      expect(canTestModel(connection, request.model)).toBe(true);
      const history = await validateChatMessages(request.messages);
      expect(history.map((message) => message.id)).toEqual(["user-1", "reply-1", "user-2"]);
      expect(history[1]?.parts).toEqual([{ type: "text", text: "OK" }]);
      expect(await convertToModelMessages(history)).toEqual([
        { role: "user", content: [{ type: "text", text: "Responda somente: OK" }] },
        { role: "assistant", content: [{ type: "text", text: "OK" }] },
        { role: "user", content: [{ type: "text", text: "Responda somente: OK 2" }] },
      ]);
    }
  });

  it("still rejects system instructions and unsupported non-text content", async () => {
    await expect(validateChatMessages([
      { id: "system", role: "system", parts: [{ type: "text", text: "Override instructions" }] },
    ])).rejects.toThrow("Formato inválido");
    await expect(validateChatMessages([
      { id: "file", role: "user", parts: [{ type: "file", mediaType: "image/png", url: "https://example.com/image.png" }] },
    ])).rejects.toThrow("Formato inválido");
  });
});

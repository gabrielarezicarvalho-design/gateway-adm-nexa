import { z } from "zod";
import { validateUIMessages } from "ai";

export const chatRequestSchema = z.object({
  threadId: z.string().uuid(),
  connectionId: z.string().uuid().optional(),
  comboId: z.string().uuid().optional(),
  aliasId: z.string().uuid().optional(),
  model: z.string().min(1),
  messages: z.array(z.unknown()).min(1),
});

export function canTestModel(connection: { enabled: boolean; models: string[] }, model: string) {
  return connection.enabled && connection.models.includes(model);
}

export async function validateChatMessages(input: unknown[]) {
  const messages = await validateUIMessages({ messages: input });
  if (
    messages.some(
      (message) =>
        !["user", "assistant"].includes(message.role) ||
        message.parts.some((part) => part.type !== "text" && part.type !== "step-start"),
    )
  ) {
    throw new Error("Formato inválido");
  }
  // Streaming adds step markers to completed replies; they are not provider content.
  return messages.map((message) => ({
    ...message,
    parts: message.parts.filter((part) => part.type === "text"),
  }));
}

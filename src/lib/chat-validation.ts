import { z } from "zod";

export const chatRequestSchema = z.object({
  threadId: z.string().uuid(),
  connectionId: z.string().uuid(),
  model: z.string().min(1),
  messages: z.array(z.unknown()).min(1),
});

export function canTestModel(connection: { enabled: boolean; models: string[] }, model: string) {
  return connection.enabled && connection.models.includes(model);
}

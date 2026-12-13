import { z } from "zod";

export const gatewayBodySchema = z.object({
  model: z.string().min(1).max(200),
  stream: z.boolean().optional(),
  messages: z.array(z.object({ role: z.enum(["user", "assistant", "system", "tool", "developer"]), content: z.unknown().optional() }).passthrough()).min(1).max(1000).optional(),
}).passthrough();

/** Embeddings are non-streaming; validate text batches and tokenized inputs. */
const embeddingText = z.string().min(1).max(1_000_000);
const embeddingTokens = z.array(z.number().int().nonnegative().max(2_147_483_647)).min(1).max(100_000);
export const embeddingsBodySchema = gatewayBodySchema.extend({
  input: z.union([embeddingText, z.array(embeddingText).min(1).max(2048), embeddingTokens, z.array(embeddingTokens).min(1).max(2048)]),
  stream: z.literal(false).optional(),
  encoding_format: z.enum(["float", "base64"]).optional(),
  dimensions: z.number().int().min(1).max(65_536).optional(),
  user: z.string().max(200).optional(),
}).strict();

/** Native Responses input includes messages, function calls and tool results. */
export const responsesBodySchema = gatewayBodySchema.extend({
  input: z.union([z.string().max(4_000_000), z.array(z.record(z.unknown())).max(1000)]).optional(),
  previous_response_id: z.string().min(1).max(200).optional(),
}).refine((body) => body.input !== undefined || body.previous_response_id !== undefined, {
  message: "Envie input ou previous_response_id.",
});

export function gatewayOperation(path: string, method: string) {
  if (method === "GET" && path === "v1/models") return { scope: "models", upstream: "/models", needsMessages: false };
  if (method === "GET" && path === "v1/usage") return { scope: "models", upstream: "", needsMessages: false };
  if (method !== "POST") return null;
  const paths: Record<string, { scope: string; upstream: string; needsMessages: boolean }> = {
    "v1/chat/completions": { scope: "chat", upstream: "/chat/completions", needsMessages: true },
    "v1/responses": { scope: "chat", upstream: "/responses", needsMessages: false },
    "v1/messages": { scope: "chat", upstream: "/messages", needsMessages: true },
    "v1/messages/count_tokens": { scope: "chat", upstream: "/messages/count_tokens", needsMessages: true },
    "v1/embeddings": { scope: "embeddings", upstream: "/embeddings", needsMessages: false },
    "v1/images/generations": { scope: "images", upstream: "/images/generations", needsMessages: false },
  };
  return paths[path] ?? null;
}

export function availableModels(connections: { models: string[] }[], allowed: string[]) {
  return [...new Set(connections.flatMap((c) => c.models))].filter((model) => !allowed.length || allowed.includes(model));
}
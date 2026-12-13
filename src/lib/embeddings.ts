import { z } from "zod";

const count = z.number().int().nonnegative().safe();
const embeddingsResponseSchema = z.object({
  object: z.literal("list"),
  model: z.string().min(1),
  data: z.array(z.object({
    object: z.literal("embedding"),
    index: count,
    embedding: z.union([z.array(z.number().finite()).min(1).max(65_536), z.string().min(1).max(1_000_000)]),
  }).passthrough()).min(1).max(2048),
  usage: z.object({ prompt_tokens: count, total_tokens: count }).passthrough().optional(),
}).passthrough().refine((body) => !body["error"], { message: "O fornecedor retornou um erro em vez de vetores." });

export function parseEmbeddingsResponse(text: string, input: unknown) {
  const result = embeddingsResponseSchema.parse(JSON.parse(text));
  const batchSize = Array.isArray(input) && typeof input[0] !== "number" ? input.length : 1;
  if (result.data.length !== batchSize || result.data.some((row, index) => row.index !== index)) {
    throw new Error("O fornecedor retornou um lote de vetores incompleto ou fora de ordem.");
  }
  return result;
}

/** Bound large vector responses without the generic stream observer's 2MB usage cutoff. */
export async function readEmbeddingsResponse(response: Response) {
  if (!response.body) throw new Error("O fornecedor retornou uma resposta vazia.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 16_000_000) {
        await reader.cancel();
        throw new Error("A resposta de embeddings excedeu o limite de 16 MB.");
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    return text + decoder.decode();
  } finally { reader.releaseLock(); }
}
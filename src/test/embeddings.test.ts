import { describe, expect, it } from "vitest";
import { embeddingsBodySchema, gatewayOperation } from "@/lib/gateway-validation";
import { parseEmbeddingsResponse, readEmbeddingsResponse } from "@/lib/embeddings";

const result = { object: "list", model: "private-model", data: [{ object: "embedding", index: 0, embedding: [0.1, -0.2] }], usage: { prompt_tokens: 5, total_tokens: 5 } };
describe("embeddings validation", () => {
  it("requires the embeddings scope", () => {
    expect(gatewayOperation("v1/embeddings", "POST")).toEqual({ scope: "embeddings", upstream: "/embeddings", needsMessages: false });
    expect(gatewayOperation("v1/embeddings", "GET")).toBeNull();
  });
  it.each(["Texto", ["Texto", "Outro"], [1, 2, 3], [[1, 2], [3]]])("accepts native input %j", (input) => {
    expect(embeddingsBodySchema.parse({ model: "combo", input, dimensions: 512, encoding_format: "float" })).toEqual({ model: "combo", input, dimensions: 512, encoding_format: "float" });
  });
  it.each([undefined, "", [], [""], [1, -1], true, { role: "user" }])("rejects invalid input %j", (input) => {
    expect(embeddingsBodySchema.safeParse({ model: "combo", input }).success).toBe(false);
  });
  it("rejects streaming and unsupported dimensions", () => {
    expect(embeddingsBodySchema.safeParse({ model: "combo", input: "Texto", stream: true }).success).toBe(false);
    expect(embeddingsBodySchema.safeParse({ model: "combo", input: "Texto", dimensions: 0 }).success).toBe(false);
  });
  it("preserves native vectors and actual usage", () => {
    expect(parseEmbeddingsResponse(JSON.stringify(result), "Texto")).toEqual(result);
  });
  it("rejects incomplete batches and errors masquerading as success", () => {
    expect(() => parseEmbeddingsResponse(JSON.stringify(result), ["Texto", "Outro"])).toThrow();
    expect(() => parseEmbeddingsResponse(JSON.stringify({ ...result, error: { message: "failure" } }), "Texto")).toThrow();
    expect(() => parseEmbeddingsResponse(JSON.stringify({ ...result, data: [] }), "Texto")).toThrow();
  });
  it("reads vector payloads larger than the generic observer cutoff", async () => {
    const text = JSON.stringify({ ...result, padding: "x".repeat(2_100_000) });
    expect(await readEmbeddingsResponse(new Response(text))).toBe(text);
  });
  it("bounds oversized responses", async () => {
    await expect(readEmbeddingsResponse(new Response("x".repeat(16_000_001)))).rejects.toThrow("16 MB");
  });
});
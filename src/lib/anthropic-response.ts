/** Keep native Anthropic JSON separate from the streaming transport. */
export function anthropicRequestBody<T extends Record<string, unknown> & { stream?: boolean | undefined }>(body: T): T & { stream: boolean } {
  return { ...body, stream: body.stream ?? false };
}

export function parseAnthropicMessage(text: string): Record<string, unknown> {
  // Some compatible providers append an SSE terminator to a complete JSON message.
  const message: unknown = JSON.parse(text.replace(/\s*data:\s*\[DONE\]\s*$/, ""));
  if (!message || typeof message !== "object" || Array.isArray(message)) throw new Error("Invalid Anthropic message");
  const result = message as Record<string, unknown>;
  const usage = result["usage"];
  if (result["type"] !== "message" || !Array.isArray(result["content"]) || !usage || typeof usage !== "object" || Array.isArray(usage)) {
    throw new Error("Invalid Anthropic message");
  }
  const tokens = usage as Record<string, unknown>;
  for (const name of ["input_tokens", "output_tokens"]) {
    if (typeof tokens[name] !== "number" || !Number.isFinite(tokens[name]) || tokens[name] < 0) {
      throw new Error("Invalid Anthropic token usage");
    }
  }
  return result;
}
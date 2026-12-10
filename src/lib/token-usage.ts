export type TokenUsage = { input: number; output: number; total: number };

const object = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;

/** Only provider-reported counts; never estimate tokens from message text. */
export function extractTokenUsage(value: unknown): TokenUsage {
  const root = object(value);
  const usage = object(root["usage"] ?? object(root["message"])["usage"] ?? object(root["response"])["usage"]);
  const input = count(usage["prompt_tokens"] ?? usage["input_tokens"])
    + count(usage["cache_creation_input_tokens"]) + count(usage["cache_read_input_tokens"]);
  const output = count(usage["completion_tokens"] ?? usage["output_tokens"]);
  const total = Math.max(input + output, count(usage["total_tokens"]), count(object(root["free_ai_usage"])["tokens_charged"]));
  return { input, output, total };
}

/** Observe native JSON/SSE without changing bytes or buffering the response for the client. */
export function observeTokenUsage(body: ReadableStream<Uint8Array>, sse: boolean, save: (usage: TokenUsage) => Promise<void>) {
  const decoder = new TextDecoder();
  let buffer = "";
  let overflow = false;
  const usage: TokenUsage = { input: 0, output: 0, total: 0 };
  const parse = (text: string) => {
    try {
      const next = extractTokenUsage(JSON.parse(text.replace(/\s*data:\s*\[DONE\]\s*$/, "")));
      usage.input = Math.max(usage.input, next.input);
      usage.output = Math.max(usage.output, next.output);
      usage.total = Math.max(usage.total, next.total, usage.input + usage.output);
    } catch { /* Non-usage events are ignored. */ }
  };
  const consume = () => {
    let end: number;
    while ((end = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!overflow && line.startsWith("data:")) parse(line.slice(5).trim());
      overflow = false;
    }
  };
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      buffer += decoder.decode(chunk, { stream: true });
      if (sse) consume();
      if (buffer.length > 2_000_000) { buffer = ""; overflow = true; }
    },
    async flush() {
      buffer += decoder.decode();
      if (sse) { buffer += "\n"; consume(); }
      else if (!overflow) parse(buffer);
      if (usage.total > 0) await save(usage);
    },
  }));
}
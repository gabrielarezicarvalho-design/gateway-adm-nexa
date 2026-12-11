import { extractTokenUsage } from "./token-usage";

export interface RequestMetrics {
  input_tokens: number | null;
  output_tokens: number | null;
  cache_read_tokens: number | null;
  cache_creation_tokens: number | null;
}
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
export const emptyRequestMetrics = (): RequestMetrics => ({ input_tokens: null, output_tokens: null, cache_read_tokens: null, cache_creation_tokens: null });

export function requestMetrics(value: unknown): RequestMetrics {
  const root = object(value);
  const raw = root["usage"] ?? object(root["message"])["usage"] ?? object(root["response"])["usage"];
  const usage = object(raw);
  const tokens = extractTokenUsage(value);
  return {
    input_tokens: count(usage["input_tokens"] ?? usage["prompt_tokens"]) === null ? null : tokens.input,
    output_tokens: count(usage["output_tokens"] ?? usage["completion_tokens"]),
    cache_read_tokens: count(usage["cache_read_input_tokens"] ?? object(usage["input_tokens_details"])["cached_tokens"] ?? object(usage["prompt_tokens_details"])["cached_tokens"]),
    cache_creation_tokens: count(usage["cache_creation_input_tokens"]),
  };
}

/** Observe before any protocol filtering. Preserve bytes; missing counts remain unknown. */
export function observeRequestLog(body: ReadableStream<Uint8Array>, sse: boolean, finish: (status: number, metrics: RequestMetrics) => Promise<void>, status: number) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const metrics = emptyRequestMetrics();
  let buffer = "", overflow = false, ended = false;
  let resultStatus = status;
  const parse = (text: string) => {
    try {
      const value: unknown = JSON.parse(text.replace(/\s*data:\s*\[DONE\]\s*$/, ""));
      const root = object(value);
      if (root["type"] === "error" || root["type"] === "response.failed" || root["error"]) resultStatus = 502;
      const next = requestMetrics(value);
      for (const key of Object.keys(metrics) as (keyof RequestMetrics)[]) {
        const value = next[key];
        if (value !== null) metrics[key] = Math.max(metrics[key] ?? 0, value);
      }
    } catch { /* Non-JSON markers contain no metrics. */ }
  };
  const consume = () => {
    let index: number;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index).trim(); buffer = buffer.slice(index + 1);
      if (!overflow && line.startsWith("data:")) parse(line.slice(5).trim());
      overflow = false;
    }
  };
  const end = async (code: number) => { if (ended) return; ended = true; await finish(code, metrics); };
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) {
          buffer += decoder.decode();
          if (sse) { buffer += "\n"; consume(); } else if (!overflow) parse(buffer);
          await end(resultStatus); controller.close(); return;
        }
        buffer += decoder.decode(chunk.value, { stream: true });
        if (sse) consume();
        if (buffer.length > 2_000_000) { buffer = ""; overflow = true; }
        controller.enqueue(chunk.value);
      } catch (error) { await end(502); controller.error(error); }
    },
    async cancel(reason) { try { await reader.cancel(reason); } finally { await end(499); } },
  });
}
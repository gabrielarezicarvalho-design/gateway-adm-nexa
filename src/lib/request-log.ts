import { extractTokenUsage } from "./token-usage";
import { FAILURE_CAPTURE_LIMIT, type RequestFailure } from "./request-failure";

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
export function observeRequestLog(body: ReadableStream<Uint8Array>, sse: boolean, finish: (status: number, metrics: RequestMetrics, failure?: RequestFailure) => Promise<void>, status: number) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const metrics = emptyRequestMetrics();
  let buffer = "", overflow = false, ended = false;
  let resultStatus = status;
  let rawResponse = "", truncated = false;
  let cause = "";
  const capture = (text: string) => {
    const remaining = FAILURE_CAPTURE_LIMIT - rawResponse.length;
    rawResponse += text.slice(0, remaining);
    if (text.length > remaining) truncated = true;
  };
  const parse = (text: string) => {
    try {
      const value: unknown = JSON.parse(text.replace(/\s*data:\s*\[DONE\]\s*$/, ""));
      const root = object(value);
      if (root["type"] === "error" || root["type"] === "response.failed" || root["error"]) {
        resultStatus = 502;
        cause = "O fornecedor enviou um evento ou objeto de erro após aceitar a chamada.";
        // Retain the actual failing event even after a long successful prefix.
        rawResponse = text.slice(0, FAILURE_CAPTURE_LIMIT);
        truncated = text.length > FAILURE_CAPTURE_LIMIT;
      }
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
  const end = async (code: number) => {
    if (ended) return; ended = true;
    if (code >= 400) await finish(code, metrics, { cause: cause || (code === 499 ? "O cliente interrompeu a leitura da resposta." : "A leitura da resposta do fornecedor foi interrompida."), raw_response: rawResponse || null, truncated });
    else await finish(code, metrics);
  };
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) {
          const final = decoder.decode(); capture(final); buffer += final;
          if (sse) { buffer += "\n"; consume(); } else if (!overflow) parse(buffer);
          await end(resultStatus); controller.close(); return;
        }
        const text = decoder.decode(chunk.value, { stream: true });
        capture(text); buffer += text;
        if (sse) consume();
        if (buffer.length > 2_000_000) { buffer = ""; overflow = true; }
        controller.enqueue(chunk.value);
      } catch (error) { await end(502); controller.error(error); }
    },
    async cancel(reason) { try { await reader.cancel(reason); } finally { await end(499); } },
  });
}
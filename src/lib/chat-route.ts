/** Paths tried in order for OpenAI chat calls; some providers (Free.ai) reject certain models on the standard path with 400 but serve them on `/chat/`. */
export function chatCompletionPaths(baseUrl: string): string[] {
  const base = baseUrl.replace(/\/+$/, "");
  return [`${base}/chat/completions`, `${base}/chat/`];
}

/** POST to the standard chat path, retrying the alternate path only when the provider answers 400. */
export async function postChat(baseUrl: string, init: RequestInit, doFetch: typeof fetch = fetch): Promise<Response> {
  const [primary = "", alternate = ""] = chatCompletionPaths(baseUrl);
  const first = await doFetch(primary, init);
  if (first.status !== 400) return first;
  const second = await doFetch(alternate, init);
  if (second.ok) { await first.body?.cancel(); return second; }
  await second.body?.cancel();
  return first;
}

/** Drops provider-specific SSE events that are not OpenAI chunks (e.g. Free.ai's trailing `free_ai_usage`), keeping `[DONE]`, chunks and errors. */
export function keepOpenAIChunks(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const keep = (event: string) => {
    const data = event.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
    if (!data || data === "[DONE]") return true;
    try { const json = JSON.parse(data); return "choices" in json || "error" in json; } catch { return true; }
  };
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, "\n");
      let i;
      while ((i = buffer.indexOf("\n\n")) >= 0) {
        const event = buffer.slice(0, i);
        buffer = buffer.slice(i + 2);
        if (keep(event)) controller.enqueue(encoder.encode(event + "\n\n"));
      }
    },
    flush(controller) {
      if (buffer.trim() && keep(buffer)) controller.enqueue(encoder.encode(buffer));
    },
  }));
}

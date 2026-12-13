/** Change only protocol envelope model identifiers; never rewrite tool arguments or answer content. */
export function publicComboEnvelope(raw: unknown, model: string): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const root = { ...raw as Record<string, unknown> };
  if (typeof root["model"] === "string") root["model"] = model;
  for (const name of ["message", "response"]) {
    const nested = root[name];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      const envelope = nested as Record<string, unknown>;
      if (typeof envelope["model"] === "string") root[name] = { ...envelope, model };
    }
  }
  return root;
}

/** Applied after native usage/log observation, keeping the original public combo during silent fallback. */
export function publicComboBody(body: ReadableStream<Uint8Array>, sse: boolean, model: string): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const rewrite = (text: string) => {
    try {
      const parsed: unknown = JSON.parse(text);
      const rewritten = publicComboEnvelope(parsed, model);
      return JSON.stringify(rewritten) === JSON.stringify(parsed) ? text : JSON.stringify(rewritten);
    }
    catch { return text; }
  };
  const frame = (text: string) => {
    const lines = text.split("\n");
    const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
    if (!data || data === "[DONE]") return text;
    const replacement = rewrite(data);
    if (replacement === data) return text;
    let inserted = false;
    return lines.flatMap((line) => {
      if (!line.startsWith("data:")) return [line];
      if (inserted) return [];
      inserted = true;
      return [`data: ${replacement}`];
    }).join("\n");
  };
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      if (sse) {
        let match;
        while ((match = /\r?\n\r?\n/.exec(buffer))) {
          const original = buffer.slice(0, match.index);
          const separator = match[0];
          buffer = buffer.slice(match.index + separator.length);
          const text = original.replace(/\r\n/g, "\n");
          const rewritten = frame(text);
          controller.enqueue(encoder.encode(rewritten === text ? original + separator : rewritten + "\n\n"));
        }
      }
      if (buffer.length > 4_000_000) throw new Error("Resposta do combo excedeu o limite de apresentação.");
    },
    flush(controller) {
      buffer += decoder.decode();
      if (buffer) controller.enqueue(encoder.encode(sse ? frame(buffer.replace(/\r\n/g, "\n")) : rewrite(buffer)));
    },
  }));
}
/** Deploy alone uses OpenAI on the wire, even when a client speaks Messages. */
type Obj = Record<string, unknown>;
const object = (value: unknown): Obj => value && typeof value === "object" && !Array.isArray(value) ? value as Obj : {};
const items = (value: unknown): unknown[] => Array.isArray(value) ? value : [];

export function isDeploy(base: string): boolean {
  try { const url = new URL(base); return url.protocol === "https:" && url.hostname === "api.deploy.com"; }
  catch { return false; }
}

export function deployChatUrl(base: string): string {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/\/+$/, "").replace(/\/v1$/, "") + "/v1/chat/completions";
  return url.toString();
}

function contentPart(value: unknown): Obj {
  const block = object(value);
  if (block["type"] === "text") return { type: "text", text: block["text"] };
  if (block["type"] === "image") {
    const source = object(block["source"]);
    if (source["type"] === "base64") return { type: "image_url", image_url: { url: `data:${source["media_type"]};base64,${source["data"]}` } };
    if (source["type"] === "url") return { type: "image_url", image_url: { url: source["url"] } };
  }
  throw new Error("Tipo de conteúdo não compatível com a Deploy.");
}

/** Whitelist Messages parameters; do not leak Anthropic-only fields or OpenAI store. */
export function deployRequest(body: Obj, anthropic: boolean): Obj {
  if (!anthropic) {
    const { store: _store, ...result } = body;
    return result["stream"] ? { ...result, stream_options: { ...object(result["stream_options"]), include_usage: true } } : result;
  }
  const messages: Obj[] = [];
  if (body["system"]) messages.push({ role: "system", content: typeof body["system"] === "string" ? body["system"] : items(body["system"]).map(contentPart) });
  for (const value of items(body["messages"])) {
    const message = object(value);
    if (typeof message["content"] === "string") { messages.push({ role: message["role"], content: message["content"] }); continue; }
    const blocks = items(message["content"]);
    if (message["role"] === "assistant") {
      const calls = blocks.map(object).filter((block) => block["type"] === "tool_use").map((block) => ({
        id: block["id"], type: "function", function: { name: block["name"], arguments: JSON.stringify(block["input"] ?? {}) },
      }));
      const content = blocks.filter((block) => object(block)["type"] !== "tool_use").map(contentPart);
      messages.push({ role: "assistant", content: content.length ? content : null, ...(calls.length ? { tool_calls: calls } : {}) });
    } else {
      // Flush around tool results so result IDs and the client's original order survive.
      let content: Obj[] = [];
      const flush = () => { if (content.length) messages.push({ role: message["role"], content }); content = []; };
      for (const value of blocks) {
        const block = object(value);
        if (block["type"] === "tool_result") {
          flush();
          messages.push({ role: "tool", tool_call_id: block["tool_use_id"], content: typeof block["content"] === "string" ? block["content"] : items(block["content"]).map(contentPart) });
        } else content.push(contentPart(block));
      }
      flush();
    }
  }
  const result: Obj = { model: body["model"], messages, stream: body["stream"] ?? false };
  for (const name of ["max_tokens", "temperature", "top_p"]) if (body[name] !== undefined) result[name] = body[name];
  if (body["stop_sequences"] !== undefined) result["stop"] = body["stop_sequences"];
  if (body["tools"] !== undefined) result["tools"] = items(body["tools"]).map((value) => {
    const tool = object(value);
    if (typeof tool["name"] !== "string" || !tool["input_schema"]) throw new Error("Ferramenta não compatível com a Deploy.");
    return { type: "function", function: { name: tool["name"], ...(tool["description"] ? { description: tool["description"] } : {}), parameters: tool["input_schema"] } };
  });
  const choice = object(body["tool_choice"]);
  if (choice["type"] === "auto") result["tool_choice"] = "auto";
  else if (choice["type"] === "any") result["tool_choice"] = "required";
  else if (choice["type"] === "none") result["tool_choice"] = "none";
  else if (choice["type"] === "tool") result["tool_choice"] = { type: "function", function: { name: choice["name"] } };
  if (choice["disable_parallel_tool_use"] !== undefined) result["parallel_tool_calls"] = !choice["disable_parallel_tool_use"];
  if (result["stream"]) result["stream_options"] = { include_usage: true };
  return result;
}

function usage(value: unknown): Obj {
  const raw = object(value);
  for (const field of ["prompt_tokens", "completion_tokens"]) {
    if (typeof raw[field] !== "number" || !Number.isSafeInteger(raw[field]) || Number(raw[field]) < 0) throw new Error("A Deploy não informou o consumo real.");
  }
  return { input_tokens: raw["prompt_tokens"], output_tokens: raw["completion_tokens"] };
}

function stopReason(value: unknown): string {
  if (value === "tool_calls" || value === "function_call") return "tool_use";
  if (value === "length") return "max_tokens";
  if (value === "stop") return "end_turn";
  throw new Error("Encerramento não compatível com a Deploy.");
}

export function deployMessage(raw: unknown, model: string): Obj {
  const root = object(raw);
  const choice = object(items(root["choices"])[0]);
  const message = object(choice["message"]);
  if (root["error"] || message["role"] !== "assistant") throw new Error("Resposta inválida da Deploy.");
  const content: Obj[] = [];
  if (typeof message["content"] === "string" && message["content"]) content.push({ type: "text", text: message["content"] });
  for (const value of items(message["tool_calls"])) {
    const tool = object(value), fn = object(tool["function"]);
    if (typeof tool["id"] !== "string" || typeof fn["name"] !== "string" || typeof fn["arguments"] !== "string") throw new Error("Ferramenta inválida da Deploy.");
    const input: unknown = JSON.parse(fn["arguments"]);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Argumentos inválidos da Deploy.");
    content.push({ type: "tool_use", id: tool["id"], name: fn["name"], input });
  }
  return { id: typeof root["id"] === "string" ? root["id"] : "msg_deploy", type: "message", role: "assistant", model, content,
    stop_reason: stopReason(choice["finish_reason"]), stop_sequence: null, usage: usage(root["usage"]) };
}

/** Incremental SSE parser, preserving backpressure and upstream cancellation. */
export function deployStream(body: ReadableStream<Uint8Array>, model: string, anthropic: boolean): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  let buffer = "", started = false, finished = false, nextIndex = 0, textIndex: number | undefined;
  let finalUsage: Obj | undefined, reason: unknown;
  const tools = new Map<number, { index: number; id: string; name: string; args: string; opened: boolean }>();
  const opened: number[] = [];
  const event = (controller: TransformStreamDefaultController<Uint8Array>, type: string, data: Obj) => controller.enqueue(encoder.encode(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`));
  const openTool = (controller: TransformStreamDefaultController<Uint8Array>, tool: { index: number; id: string; name: string; args: string; opened: boolean }) => {
    if (!tool.opened && tool.id && tool.name) {
      event(controller, "content_block_start", { index: tool.index, content_block: { type: "tool_use", id: tool.id, name: tool.name, input: {} } });
      tool.opened = true; opened.push(tool.index);
    }
    if (tool.opened && tool.args) { event(controller, "content_block_delta", { index: tool.index, delta: { type: "input_json_delta", partial_json: tool.args } }); tool.args = ""; }
  };
  const end = (controller: TransformStreamDefaultController<Uint8Array>) => {
    if (finished) return;
    for (const tool of tools.values()) openTool(controller, tool);
    if (!started || !finalUsage || !reason || [...tools.values()].some((tool) => !tool.opened)) throw new Error("Transmissão incompleta da Deploy.");
    for (const index of opened) event(controller, "content_block_stop", { index });
    event(controller, "message_delta", { delta: { stop_reason: stopReason(reason), stop_sequence: null }, usage: finalUsage });
    event(controller, "message_stop", {});
    finished = true;
  };
  const parse = (frame: string, controller: TransformStreamDefaultController<Uint8Array>) => {
    const data = frame.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).join("\n");
    if (!data) return;
    if (data === "[DONE]") { if (anthropic) end(controller); else { controller.enqueue(encoder.encode("data: [DONE]\n\n")); finished = true; } return; }
    const root = object(JSON.parse(data));
    if (root["error"]) throw new Error("Falha na transmissão da Deploy.");
    if (!anthropic) { if ("choices" in root) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ ...root, model })}\n\n`)); return; }
    if (finished) return;
    if (root["usage"]) finalUsage = usage(root["usage"]);
    const choice = object(items(root["choices"])[0]);
    const delta = object(choice["delta"]);
    if (!started) {
      event(controller, "message_start", { message: { id: typeof root["id"] === "string" ? root["id"] : "msg_deploy", type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: finalUsage ?? { input_tokens: 0, output_tokens: 0 } } });
      started = true;
    }
    if (typeof delta["content"] === "string" && delta["content"]) {
      if (textIndex === undefined) { textIndex = nextIndex++; opened.push(textIndex); event(controller, "content_block_start", { index: textIndex, content_block: { type: "text", text: "" } }); }
      event(controller, "content_block_delta", { index: textIndex, delta: { type: "text_delta", text: delta["content"] } });
    }
    for (const value of items(delta["tool_calls"])) {
      const call = object(value), fn = object(call["function"]);
      if (typeof call["index"] !== "number") throw new Error("Índice de ferramenta inválido.");
      let tool = tools.get(call["index"]);
      if (!tool) { tool = { index: nextIndex++, id: "", name: "", args: "", opened: false }; tools.set(call["index"], tool); }
      if (typeof call["id"] === "string") tool.id += call["id"];
      if (typeof fn["name"] === "string") tool.name += fn["name"];
      if (typeof fn["arguments"] === "string") tool.args += fn["arguments"];
      // Metadata can span multiple chunks; publish it only once arguments begin.
      if (tool.args || tool.opened) openTool(controller, tool);
    }
    if (choice["finish_reason"]) reason = choice["finish_reason"];
  };
  const consume = (controller: TransformStreamDefaultController<Uint8Array>) => {
    let index: number;
    while ((index = buffer.indexOf("\n\n")) >= 0) { const frame = buffer.slice(0, index); buffer = buffer.slice(index + 2); parse(frame, controller); }
    if (buffer.length > 2_000_000) throw new Error("Evento muito grande da Deploy.");
  };
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) { buffer += decoder.decode(chunk, { stream: true }); buffer = buffer.replace(/\r\n/g, "\n"); consume(controller); },
    flush(controller) {
      buffer += decoder.decode(); consume(controller);
      if (buffer.trim()) parse(buffer, controller);
      if (anthropic) end(controller);
      else if (!finished) throw new Error("Transmissão incompleta da Deploy.");
    },
  }));
}
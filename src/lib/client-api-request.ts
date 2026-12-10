/** Each application uses its native protocol; no chat-to-Responses conversion. */
export function clientApiRequest(mode: "claude" | "codex", model: string, limit: number, prompt: string) {
  return mode === "claude"
    ? { endpoint: "messages", body: { model, max_tokens: limit, stream: false, messages: [{ role: "user", content: prompt }] } }
    : { endpoint: "responses", body: { model, max_output_tokens: limit, stream: false, input: prompt } };
}
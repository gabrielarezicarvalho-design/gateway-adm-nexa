import { describe, expect, it, vi } from "vitest";
import { observeRequestLog, requestMetrics, type RequestMetrics } from "@/lib/request-log";

describe("real request log metrics", () => {
  it("reads Anthropic cache creation and read counts without estimating", () => {
    expect(requestMetrics({ usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 7, cache_creation_input_tokens: 3 } })).toEqual({ input_tokens: 20, output_tokens: 5, cache_read_tokens: 7, cache_creation_tokens: 3 });
  });
  it("reads native Responses cached tokens without adding them twice to input", () => {
    expect(requestMetrics({ response: { usage: { input_tokens: 20, output_tokens: 5, input_tokens_details: { cached_tokens: 7 } } } })).toEqual({ input_tokens: 20, output_tokens: 5, cache_read_tokens: 7, cache_creation_tokens: null });
  });
  it("keeps unavailable cache unknown rather than reporting zero", () => {
    expect(requestMetrics({ usage: { prompt_tokens: 4, completion_tokens: 2 } }).cache_read_tokens).toBeNull();
    expect(requestMetrics({ usage: { prompt_tokens_details: { cached_tokens: 0 } } }).cache_read_tokens).toBe(0);
  });
  it("preserves split SSE bytes and logs final metrics once", async () => {
    const raw = 'event: message_start\ndata: {"message":{"usage":{"input_tokens":10,"cache_read_input_tokens":7}}}\n\nevent: message_delta\ndata: {"usage":{"output_tokens":5}}\n\n';
    const bytes = new TextEncoder().encode(raw);
    const stream = new ReadableStream<Uint8Array>({ start(c) { for (let i=0;i<bytes.length;i+=3) c.enqueue(bytes.slice(i,i+3)); c.close(); } });
    const finish = vi.fn<(status: number, metrics: RequestMetrics) => Promise<void>>(async () => undefined);
    expect(await new Response(observeRequestLog(stream, true, finish, 200)).text()).toBe(raw);
    expect(finish).toHaveBeenCalledExactlyOnceWith(200, { input_tokens: 17, output_tokens: 5, cache_read_tokens: 7, cache_creation_tokens: null });
  });
  it("records provider SSE errors as failed rather than successful headers", async () => {
    const body = new Response('data: {"type":"response.failed","error":{"message":"failure"}}\n\n').body;
    if (!body) throw new Error("No stream");
    const finish = vi.fn<(status: number, metrics: RequestMetrics) => Promise<void>>(async () => undefined);
    await new Response(observeRequestLog(body, true, finish, 200)).text();
    expect(finish.mock.calls[0]?.[0]).toBe(502);
  });
  it("records cancellation once", async () => {
    const stream = new ReadableStream<Uint8Array>({ pull() {}, cancel() {} });
    const finish = vi.fn<(status: number, metrics: RequestMetrics) => Promise<void>>(async () => undefined);
    await observeRequestLog(stream, true, finish, 200).cancel();
    expect(finish).toHaveBeenCalledOnce();
    expect(finish.mock.calls[0]?.[0]).toBe(499);
  });
});
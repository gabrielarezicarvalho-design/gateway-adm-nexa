import { describe, expect, it, vi } from "vitest";
import { failureCause, readFailureResponse, sanitizeFailure, FAILURE_DISPLAY_LIMIT } from "@/lib/request-failure";
import { observeRequestLog } from "@/lib/request-log";

describe("failed request evidence", () => {
  it("masks credentials and opaque provider keys before saving raw responses", () => {
    const result = sanitizeFailure({ cause: "provider-opaque-value refused", raw_response: '{"error":"sk-nx-abcdefgh","password":"private-value","debug":"provider-opaque-value"}', truncated: false }, ["provider-opaque-value"]);
    expect(result.raw_response).not.toContain("sk-nx-abcdefgh");
    expect(result.raw_response).not.toContain("private-value");
    expect(result.raw_response).not.toContain("provider-opaque-value");
    expect(result.cause).not.toContain("provider-opaque-value");
    expect(result.raw_response).toContain("[MASCARADO]");
  });
  it("clips large responses and explicitly marks them partial", () => {
    const result = sanitizeFailure({ cause: "Failure", raw_response: "a".repeat(50000), truncated: false });
    expect(result.raw_response?.length).toBe(FAILURE_DISPLAY_LIMIT);
    expect(result.truncated).toBe(true);
  });
  it("captures actual HTTP error bodies without forwarding them", async () => {
    expect(await readFailureResponse(new Response('{"error":"Unknown model"}', { status: 404 }))).toEqual({ raw_response: '{"error":"Unknown model"}', truncated: false });
  });
  it("stops reading a stalled error body within two seconds", async () => {
    vi.useFakeTimers();
    try {
      const result = readFailureResponse(new Response(new ReadableStream({ pull() {} }), { status: 400 }));
      await vi.advanceTimersByTimeAsync(2000);
      expect(await result).toEqual({ raw_response: null, truncated: true });
    } finally { vi.useRealTimers(); }
  });
  it("records the provider error event even when successful headers are HTTP 200", async () => {
    const raw = 'data: {"type":"error","error":{"message":"overloaded"}}\n\n';
    const body = new Response(raw).body;
    if (!body) throw new Error("Missing body");
    const finish = vi.fn(async () => {});
    expect(await new Response(observeRequestLog(body, true, finish, 200)).text()).toBe(raw);
    expect(finish).toHaveBeenCalledWith(502, expect.any(Object), expect.objectContaining({ cause: "O fornecedor enviou um evento ou objeto de erro após aceitar a chamada.", raw_response: '{"type":"error","error":{"message":"overloaded"}}' }));
  });
  it("preserves failure evidence on an interrupted stream", async () => {
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({ pull(c) { if (pulls++ === 0) c.enqueue(new TextEncoder().encode("partial reply")); else c.error(new Error("broken stream")); } });
    const finish = vi.fn(async () => {});
    await expect(new Response(observeRequestLog(body, true, finish, 200)).text()).rejects.toThrow();
    expect(finish).toHaveBeenCalledWith(502, expect.any(Object), expect.objectContaining({ raw_response: "partial reply" }));
  });
  it("never invents a specific cause for historical 200 failures", () => {
    expect(failureCause(502, 200)).toContain("A causa específica não foi registrada");
  });
});

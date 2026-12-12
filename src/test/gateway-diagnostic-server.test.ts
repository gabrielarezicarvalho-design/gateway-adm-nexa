import { beforeEach, describe, expect, it, vi } from "vitest";
const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", async (load) => ({ ...await load<typeof import("@lovable.dev/ai-gateway")>(), streamResponse: stream }));
import { runGatewayDiagnostic } from "@/lib/gateway-diagnostic.server";
import { PaymentRequiredError, NetworkError } from "@lovable.dev/ai-gateway";

const input = { status: 400 as const, provider: "Deploy", endpoint: "/v1/messages" as const, error: "Bad Request", payload: JSON.stringify({ model: "claude-opus-5-5", api_key: "do-not-send-secret", max_tokens: 123 }) };
const result = { summary: "Incompatibilidade provável", findings: [{ field: "store", reason: "Campo não suportado", correction: "Remova store", certainty: "probable" }], correctedPayload: '{"model":"claude-opus-5-5","api_key":"do-not-return-secret"}', missingEvidence: ["Resposta original do fornecedor"] };
function response(completed = true) {
  return { runId: "diagnostic-run", async *[Symbol.asyncIterator]() { yield { type: "response.output_text.delta", delta: JSON.stringify(result) }; if (completed) yield { type: "response.completed" }; } };
}
describe("admin AI diagnostic execution", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("sends masked data through the SDK with no tools, timeout or provider replay", async () => {
    stream.mockResolvedValue(response());
    const output = await runGatewayDiagnostic(input);
    expect(stream).toHaveBeenCalledOnce();
    const request = stream.mock.calls[0]?.[0];
    expect(request).toMatchObject({ model: "openai/gpt-6-astra", text: { format: { type: "json_schema", strict: true } } });
    expect(request).not.toHaveProperty("store");
    expect(JSON.stringify(request)).not.toContain("do-not-send-secret");
    expect(JSON.parse(request.input).payload).toContain('"max_tokens": 123');
    expect(request).not.toHaveProperty("tools"); expect(stream.mock.calls[0]).toHaveLength(1);
    expect(output.ok).toBe(true); expect(JSON.stringify(output)).not.toContain("do-not-return-secret");
  });
  it("rejects incomplete output rather than reporting a finished diagnosis", async () => {
    stream.mockResolvedValue(response(false)); expect((await runGatewayDiagnostic(input)).ok).toBe(false);
  });
  it("shows a credit remedy without replaying or exposing remote error text", async () => {
    stream.mockRejectedValue(new PaymentRequiredError("private-provider-error"));
    const output = await runGatewayDiagnostic(input);
    expect(output).toMatchObject({ ok: false, error: expect.stringContaining("créditos") }); expect(JSON.stringify(output)).not.toContain("private-provider-error"); expect(stream).toHaveBeenCalledOnce();
  });
  it("does not replay an ambiguous network failure", async () => {
    stream.mockRejectedValue(new NetworkError("secret-error", { outcome: "unknown", ids: { runId: "failed-run" } }));
    expect(await runGatewayDiagnostic(input)).toMatchObject({ ok: false, reference: "failed-run" }); expect(stream).toHaveBeenCalledOnce();
  });
});
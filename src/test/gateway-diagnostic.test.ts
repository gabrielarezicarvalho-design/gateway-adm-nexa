import { describe, expect, it } from "vitest";
import { diagnosticInputSchema, maskDiagnosticText, maskDiagnosticValue, maskPayloadDraft, prepareDiagnostic, validateDiagnosticInput, REDACTED } from "@/lib/gateway-diagnostic";

describe("admin diagnostic secret masking", () => {
  it("masks nested credentials, authorization and cookies but preserves model and token limits", () => {
    const raw = { model: "claude-opus-5-5", max_tokens: 400, token_limit: 250000000, usage: { prompt_tokens: 23, completion_tokens: 7 }, headers: { Authorization: "Bearer test-secret", Cookie: "session=secret; another=value", "x-api-key": "plain-secret" }, config: { clientSecret: "client-secret", private_key: "private-value", password: "password-value", access_token: "token-value" } };
    expect(maskDiagnosticValue(raw)).toEqual({ ...raw, headers: { Authorization: REDACTED, Cookie: REDACTED, "x-api-key": REDACTED }, config: { clientSecret: REDACTED, private_key: REDACTED, password: REDACTED, access_token: REDACTED } });
    expect(raw.config.password).toBe("password-value");
  });
  it("masks issued key formats inside ordinary message text", () => {
    const keys = [`sk-nx-${"a".repeat(48)}`, `gw_live_${"b".repeat(48)}`, "sk-deploy-example-secret", "sb_secret_example-value"];
    const result = maskDiagnosticText(keys.join(" "));
    for (const key of keys) expect(result).not.toContain(key);
    expect(result).toBe(Array(4).fill(REDACTED).join(" "));
  });
  it("masks JWTs, basic auth, complete cookie headers and URL passwords", () => {
    const input = 'Authorization: Bearer opaque-secret\nCookie: session=first; csrf=second\nhttps://user:password@example.test\nBasic c2VjcmV0\neyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1In0.signature';
    const output = maskDiagnosticText(input);
    for (const secret of ["opaque-secret", "first", "second", "password", "c2VjcmV0", "eyJhbGci"]) expect(output).not.toContain(secret);
  });
  it("masks incomplete pasted JSON before it can become component state", () => {
    expect(maskPayloadDraft('{"api_key":"unprefixed-secret",')).not.toContain("unprefixed-secret");
    expect(maskPayloadDraft('{"api_key":"sk-deploy-test-secret')).not.toContain("sk-deploy-test-secret");
  });
  it("masks nested serialized requests and private key blocks", () => {
    const result = maskDiagnosticValue({ payload: JSON.stringify({ password: "inner-password" }), message: "-----BEGIN PRIVATE KEY-----\nprivate-material\n-----END PRIVATE KEY-----" });
    expect(JSON.stringify(result)).not.toContain("inner-password"); expect(JSON.stringify(result)).not.toContain("private-material");
  });
  it("enforces HTTP 400 and valid object JSON for diagnostic requests", () => {
    const valid = { status: 400 as const, provider: "Deploy", endpoint: "/v1/messages" as const, error: "Bad Request", payload: '{"model":"claude-opus-5-5","api_key":"secret-value"}' };
    expect(prepareDiagnostic(valid).payload).not.toContain("secret-value");
    expect(diagnosticInputSchema.safeParse({ ...valid, status: 401 }).success).toBe(false);
    expect(() => prepareDiagnostic({ ...valid, payload: "not-json" })).toThrow();
    expect(() => prepareDiagnostic({ ...valid, payload: "[]" })).toThrow();
  });
  it("does not echo attacker-provided secrets in validation failures", () => {
    let message = "";
    try { validateDiagnosticInput({ status: 400, provider: "Deploy", endpoint: "sk-nx-private-secret", error: "error", payload: "{}" }); }
    catch (error) { message = error instanceof Error ? error.message : ""; }
    expect(message).toContain("inválidos"); expect(message).not.toContain("sk-nx-private-secret");
  });
});
import { describe, expect, it, vi } from "vitest";
const { panelGuard, captured, execute } = vi.hoisted(() => ({ panelGuard: {}, captured: { middleware: [] as unknown[] }, execute: vi.fn() }));
vi.mock("@/lib/panel-access.functions", () => ({ requirePanelAccess: panelGuard }));
vi.mock("@/lib/gateway-diagnostic.server", () => ({ runGatewayDiagnostic: execute }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  middleware(value: unknown[]) { captured.middleware = value; return this; },
  inputValidator(validate: (value: unknown) => unknown) { return { handler: (handler: (arg: { data: unknown }) => unknown) => ({ validate, handler }) }; },
}) }));
import { analyzeGatewayError } from "@/lib/gateway-diagnostic.functions";
describe("diagnostic server boundary", () => {
  it("requires the existing server-verified administrative guard", () => { expect(captured.middleware).toEqual([panelGuard]); });
  it("masks secrets in validation before calling the analysis handler", () => {
    const boundary = analyzeGatewayError as unknown as { validate: (value: unknown) => unknown };
    expect(JSON.stringify(boundary.validate({ status: 400, provider: "Deploy", endpoint: "/v1/messages", error: "Bad Request", payload: '{"password":"private-password"}' }))).not.toContain("private-password");
  });
});
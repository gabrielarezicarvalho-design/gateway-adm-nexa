import { describe, expect, it, vi } from "vitest";
const { guard, captured } = vi.hoisted(() => ({ guard: {}, captured: { middleware: [] as unknown[] } }));
vi.mock("@/lib/panel-access.functions", () => ({ requirePanelAccess: guard }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  middleware(value: unknown[]) { captured.middleware = value; return this; },
  inputValidator(validate: (value: unknown) => unknown) { return { handler: (handler: (arg: unknown) => unknown) => ({ validate, handler }) }; },
}) }));
import { getRequestDetail } from "@/lib/request-detail.functions";
const boundary = getRequestDetail as unknown as { validate: (value: unknown) => unknown; handler: (arg: { data: { id: string }; context: unknown }) => Promise<unknown> };
const id = "bc2a77ef-9a08-4be5-9d14-69e1d8eb71c7";
describe("private call details", () => {
  it("requires the administrative guard, not just a signed-in session", () => { expect(captured.middleware).toEqual([guard]); });
  it("rejects invalid call IDs", () => { expect(() => boundary.validate({ id: "other-account" })).toThrow(); });
  it("filters by authenticated owner and failure state before reading evidence", async () => {
    const eq = vi.fn().mockReturnThis();
    const states = vi.fn().mockReturnThis();
    const from = vi.fn(() => ({ select: vi.fn().mockReturnThis(), eq, is: vi.fn().mockReturnThis(), in: states, maybeSingle: vi.fn(async () => ({ data: null, error: null })) }));
    expect(await boundary.handler({ data: { id }, context: { supabase: { from }, userId: "owner-a" } })).toBeNull();
    expect(eq).toHaveBeenCalledWith("user_id", "owner-a");
    expect(states).toHaveBeenCalledWith("state", ["failed", "cancelled"]);
    expect(from).toHaveBeenCalledExactlyOnceWith("gateway_request_logs");
  });
});

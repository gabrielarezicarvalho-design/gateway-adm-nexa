import { describe, it, expect } from "vitest";
import { canTestModel } from "@/lib/chat-validation";

describe("chat model selection", () => {
  it("allows only a selected model available in the active connection", () => {
    expect(canTestModel({ enabled: true, models: ["claude-opus-5-5"] }, "claude-opus-5-5")).toBe(
      true,
    );
    expect(canTestModel({ enabled: true, models: ["claude-opus-5-5"] }, "ag/claude-opus-5-5")).toBe(
      false,
    );
    expect(canTestModel({ enabled: false, models: ["claude-opus-5-5"] }, "claude-opus-5-5")).toBe(
      false,
    );
  });
});

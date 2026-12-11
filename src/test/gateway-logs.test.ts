import { describe, expect, it } from "vitest";
import { recentLogActivity, type LogActivity } from "@/lib/gateway-logs";

describe("existing log activity", () => {
  it("orders aggregate updates newest first without splitting or altering recorded consumption", () => {
    const older: LogActivity = { id: "older", api_key_id: "key-one", model: "combo-one", input_tokens: 700, output_tokens: 30, messages_count: 4, updated_at: "2026-12-10T12:00:00Z" };
    const newer: LogActivity = { ...older, id: "newer", updated_at: "2026-12-11T01:00:00Z", messages_count: 9 };
    const input = [older, newer];
    expect(recentLogActivity(input)).toEqual([newer, older]);
    expect(input).toEqual([older, newer]);
    expect(recentLogActivity(input)[0]?.input_tokens).toBe(700);
    expect(recentLogActivity(input)[0]?.messages_count).toBe(9);
  });
});
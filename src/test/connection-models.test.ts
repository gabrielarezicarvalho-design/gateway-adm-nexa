import { describe, expect, it } from "vitest";
import { extractConnectionModels, usesComboCatalog } from "@/lib/connection-models";

describe("Novrouter combo catalog", () => {
  it("uses only combos for the registered 9router and Novrouter provider names", () => {
    expect(usesComboCatalog({ name: "9router", base_url: "https://tokens-token.com/v1" })).toBe(true);
    expect(usesComboCatalog({ name: "Novrouter", base_url: "https://tokens-token.com/v1" })).toBe(true);
  });

  it("excludes individual models even if their name resembles a combo", () => {
    expect(extractConnectionModels({ data: [
      { id: "claude-opus-5-5", owned_by: "combo" },
      { id: "ag/claude-opus-5-5", owned_by: "antigravity" },
      { id: "combo-fake", owned_by: "openai" },
    ] }, true)).toEqual(["claude-opus-5-5"]);
  });

  it("does not fall back to all 97 individual models when no combos are returned", () => {
    const data = Array.from({ length: 97 }, (_, i) => ({ id: `provider/model-${i}`, owned_by: "provider" }));
    expect(extractConnectionModels({ data }, true)).toEqual([]);
  });

  it("preserves model discovery for other providers", () => {
    expect(usesComboCatalog({ name: "OpenAI", base_url: "https://api.openai.com/v1" })).toBe(false);
    expect(extractConnectionModels({ data: [{ id: "gpt-5", owned_by: "openai" }] }, false)).toEqual(["gpt-5"]);
  });
});
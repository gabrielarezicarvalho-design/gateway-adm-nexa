import { describe, expect, it } from "vitest";
import { filterClientModels, selectClientModel } from "@/lib/client-models";

describe("Client application catalogs", () => {
  const catalog = ["claude-opus-5-5", "gpt-5-codex", "claude-sonnet-5-5", "gpt-5", "gemini-pro", "not-claude", "gptish"];

  it("shows only Claude combos in Claude Code", () => {
    expect(filterClientModels(catalog, "claude")).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
  });

  it("shows only GPT combos in Codex", () => {
    expect(filterClientModels(catalog, "codex")).toEqual(["gpt-5-codex", "gpt-5"]);
  });

  it("replaces an incompatible selection when switching applications", () => {
    expect(selectClientModel(filterClientModels(catalog, "codex"), "claude-opus-5-5")).toBe("gpt-5-codex");
    expect(selectClientModel(filterClientModels(catalog, "claude"), "gpt-5")).toBe("claude-opus-5-5");
  });

  it("keeps a compatible choice and never substitutes an unauthorized model", () => {
    expect(selectClientModel(["gpt-5", "gpt-5-codex"], "gpt-5-codex")).toBe("gpt-5-codex");
    expect(selectClientModel(filterClientModels(["claude-opus-5-5"], "codex"), "claude-opus-5-5")).toBe("");
  });
});
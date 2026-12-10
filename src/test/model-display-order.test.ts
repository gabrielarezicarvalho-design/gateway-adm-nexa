import { describe, expect, it } from "vitest";
import { orderModelDisplay } from "@/lib/model-display-order";

describe("Model display order", () => {
  it("places Opus 5.5 before Fable 5.2 without moving other entries", () => {
    const names = ["gpt-5", "claude-fable-5-2", "claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"];
    expect(orderModelDisplay(names, (name) => name)).toEqual(["gpt-5", "claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2", "claude-haiku-5-5"]);
    expect(names[1]).toBe("claude-fable-5-2");
  });

  it("keeps a correct order or a catalog missing either model unchanged", () => {
    for (const names of [["claude-opus-5-5", "claude-fable-5-2"], ["claude-fable-5-2", "gpt-5"], ["gpt-5", "claude-opus-5-5"]]) {
      expect(orderModelDisplay(names, (name) => name)).toEqual(names);
    }
  });

  it("orders panel objects without reordering combo members", () => {
    const fable = { name: "Claude-fable-5-2", members: ["first", "second"] };
    const opus = { name: "claude-opus-5.5", members: ["primary", "fallback"] };
    expect(orderModelDisplay([fable, opus], (item) => item.name)).toEqual([opus, fable]);
    expect(fable.members).toEqual(["first", "second"]);
    expect(opus.members).toEqual(["primary", "fallback"]);
  });
});
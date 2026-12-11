import { describe, expect, it } from "vitest";
import { rotateTargets } from "@/lib/combos";

describe("rotateTargets", () => {
  it("each request starts at the next member and keeps the others as fallback", () => {
    const t = ["a", "b", "c"];
    expect(rotateTargets(t, 0)).toEqual(["a", "b", "c"]);
    expect(rotateTargets(t, 1)).toEqual(["b", "c", "a"]);
    expect(rotateTargets(t, 2)).toEqual(["c", "a", "b"]);
    expect(rotateTargets(t, 3)).toEqual(["a", "b", "c"]);
  });
  it("single member is unchanged", () => {
    expect(rotateTargets(["a"], 5)).toEqual(["a"]);
  });
});

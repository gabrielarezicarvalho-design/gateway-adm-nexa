import { describe, expect, it } from "vitest";
import { checkoutPlan } from "@/lib/plan-checkout";

describe("plan checkout pricing", () => {
  it("charges the catalog price and gives the package size as the token limit", () => {
    expect(checkoutPlan("tokens_250m")).toMatchObject({ priceCents: 5990, keyPlan: "tokens", tokenLimit: 250_000_000, days: null });
  });
  it("sells combos 5X and 20X as 30-day keys of their own plan", () => {
    expect(checkoutPlan("cc_mensal_5x")).toMatchObject({ priceCents: 14990, keyPlan: "cc_mensal_5x", tokenLimit: null, days: 30 });
    expect(checkoutPlan("cc_mensal_20x")).toMatchObject({ priceCents: 20990, days: 30 });
  });
  it("rejects unknown plans", () => {
    expect(checkoutPlan("free")).toBeNull();
  });
});

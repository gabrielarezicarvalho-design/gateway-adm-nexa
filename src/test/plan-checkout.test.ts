import { describe, expect, it } from "vitest";
import { checkoutPlan } from "@/lib/plan-checkout";

describe("plan checkout pricing", () => {
  it("charges the Tokens Pro catalog price and gives the package size as the token limit", () => {
    expect(checkoutPlan("tokens_250m")).toMatchObject({ priceCents: 9990, keyPlan: "tokens", tokenLimit: 250_000_000, days: null });
    expect(checkoutPlan("tokens_30m")).toMatchObject({ priceCents: 2990, tokenLimit: 30_000_000 });
    expect(checkoutPlan("tokens_150m")).toMatchObject({ priceCents: 6490, tokenLimit: 150_000_000 });
    expect(checkoutPlan("tokens_200m")).toMatchObject({ priceCents: 7990, tokenLimit: 200_000_000 });
  });
  it("sells combos 5X and 20X as 30-day keys of their own plan", () => {
    expect(checkoutPlan("cc_mensal_5x")).toMatchObject({ priceCents: 9990, keyPlan: "cc_mensal_5x", tokenLimit: null, days: 30 });
    expect(checkoutPlan("cc_mensal_20x")).toMatchObject({ priceCents: 14990, days: 30 });
  });
  it("rejects unknown plans", () => {
    expect(checkoutPlan("free")).toBeNull();
  });
});

describe("Valores cobrados dos planos Mensal e GPT", () => {
  it.each([
    ["cc_monthly_pro", 4990], ["cc_monthly_max", 9990],
    ["cc_monthly_enterprise", 14990], ["cc_monthly_teams", 19990],
    ["cc_monthly_gpt_pro", 4990], ["cc_monthly_gpt_max", 9990],
    ["cc_monthly_gpt_enterprise", 14990], ["cc_monthly_gpt_teams", 19990],
  ] as const)("%s cobra %i centavos", (code, cents) => {
    expect(checkoutPlan(code)).toMatchObject({ priceCents: cents, days: 30 });
  });
});

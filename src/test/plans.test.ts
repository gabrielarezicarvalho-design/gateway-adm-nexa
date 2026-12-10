import { describe, expect, it } from "vitest";
import { GPT_PLANS, MONTHLY_PLANS } from "@/lib/plans";

describe("Limites diários dos planos Mensal e GPT", () => {
  it.each([
    ["Pro", 15_000_000],
    ["Max", 25_000_000],
    ["Enterprise", 35_000_000],
    ["Teams", 50_000_000],
  ] as const)("%s tem %i tokens por dia nas duas categorias", (name, limit) => {
    expect(MONTHLY_PLANS.find((plan) => plan.name === name)?.dailyTokenLimit).toBe(limit);
    expect(GPT_PLANS.find((plan) => plan.name === `GPT ${name}`)?.dailyTokenLimit).toBe(limit);
  });
});
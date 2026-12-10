import { describe, expect, it } from "vitest";
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS } from "@/lib/plans";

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
describe("Preço do plano Pro", () => {
  it.each([
    ["Mensal", MONTHLY_PLANS, "Pro"],
    ["GPT", GPT_PLANS, "GPT Pro"],
  ] as const)("Pro %s custa R$ 49,90 por mês", (_category, plans, name) => {
    expect(plans.find((plan) => plan.name === name)?.priceCents).toBe(4990);
  });
});
describe("Preço dos planos Enterprise e Teams", () => {
  it.each([
    ["Mensal", MONTHLY_PLANS, "Enterprise", 19990],
    ["Mensal", MONTHLY_PLANS, "Teams", 26990],
    ["GPT", GPT_PLANS, "GPT Enterprise", 19990],
    ["GPT", GPT_PLANS, "GPT Teams", 26990],
  ] as const)("Enterprise e Teams nas duas abas: %s / %s", (_category, plans, name, cents) => {
    expect(plans.find((plan) => plan.name === name)?.priceCents).toBe(cents);
  });
});
describe("Limite diário dos combos", () => {
  it.each([
    ["Claude + GPT 5X", 25_000_000, "Até 25 milhões de tokens por dia"],
    ["Claude + GPT 20X", 50_000_000, "Até 50 milhões de tokens por dia"],
  ] as const)("%s tem %i tokens por dia", (size, limit, detail) => {
    const combo = COMBO_PLANS.find((plan) => plan.size === size);
    expect(combo?.dailyTokenLimit).toBe(limit);
    expect(combo?.detail).toBe(detail);
  });
});

import { describe, expect, it } from "vitest";
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS, TOKEN_PLANS, TOKEN_PLANS_PRO, planPurchaseMessage, planPurchaseUrl, plansSupportUrl } from "@/lib/plans";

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
    ["Mensal", MONTHLY_PLANS, "Enterprise", 14990],
    ["Mensal", MONTHLY_PLANS, "Teams", 19990],
    ["GPT", GPT_PLANS, "GPT Enterprise", 14990],
    ["GPT", GPT_PLANS, "GPT Teams", 19990],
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

describe("Mensagem de compra levada ao WhatsApp", () => {
  it.each([
    ["Pro", "Gostaria de comprar o pacote: Pro — R$ 49,90/mês"],
    ["GPT Max", "Gostaria de comprar o pacote: GPT Max — R$ 99,90/mês"],
  ] as const)("%s envia o nome e o valor do plano", (name, message) => {
    const plan = [...MONTHLY_PLANS, ...GPT_PLANS].find((p) => p.name === name);
    expect(plan && planPurchaseMessage(plan)).toBe(message);
  });

  it("pacote de tokens envia o tamanho e o valor", () => {
    const plan = TOKEN_PLANS.find((p) => p.size === "30 MILHÕES");
    expect(plan && planPurchaseMessage(plan)).toBe("Gostaria de comprar o pacote: 30 MILHÕES de tokens — R$ 19,90");
  });

  it("combo envia o nome e o valor mensal", () => {
    const plan = COMBO_PLANS.find((p) => p.size === "Claude + GPT 5X");
    expect(plan && planPurchaseMessage(plan)).toBe("Gostaria de comprar o pacote: Claude + GPT 5X — R$ 99,90/mês");
  });

  it("botão abre um link do WhatsApp", () => {
    const plan = MONTHLY_PLANS.find((p) => p.name === "Pro");
    expect(plan && planPurchaseUrl(plan)).toMatch(/^https:\/\/wa\.me\//);
  });
});

describe("Pergunta do cartão de configuração", () => {
  it("abre o atendimento com a pergunta escrita no texto", () => {
    expect(plansSupportUrl("Onde eu colo o opencode.json?")).toBe(
      "https://wa.me/5521998816461?text=Onde%20eu%20colo%20o%20opencode.json%3F",
    );
  });
});

 describe("Preços Max e Combo atualizados", () => {
  it.each([
    ["Mensal", MONTHLY_PLANS, "cc_monthly_max", 9990],
    ["GPT", GPT_PLANS, "cc_monthly_gpt_max", 9990],
    ["Combo 5X", COMBO_PLANS, "cc_mensal_5x", 9990],
    ["Combo 20X", COMBO_PLANS, "cc_mensal_20x", 14990],
  ] as const)("%s custa %i centavos", (_category, plans, code, cents) => {
    expect(plans.find((plan) => plan.code === code)?.priceCents).toBe(cents);
  });
});

describe("Preços dos pacotes de tokens na /tokens-pro", () => {
  it.each([
    ["30 MILHÕES", 2990],
    ["50 MILHÕES", 3990],
    ["100 MILHÕES", 4990],
    ["150 MILHÕES", 6490],
    ["200 MILHÕES", 7990],
    ["250 MILHÕES", 9990],
  ] as const)("%s custa %i centavos", (size, cents) => {
    expect(TOKEN_PLANS_PRO.find((plan) => plan.size === size)?.priceCents).toBe(cents);
  });

  it("a /planos da GG Max mantém os próprios preços", () => {
    expect(TOKEN_PLANS.find((plan) => plan.size === "30 MILHÕES")?.priceCents).toBe(1990);
    expect(TOKEN_PLANS.find((plan) => plan.size === "250 MILHÕES")?.priceCents).toBe(5990);
  });
});

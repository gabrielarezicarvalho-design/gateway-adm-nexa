import { describe, expect, it } from "vitest";
import { keyPlanDailyLimit, keyPlanBalance } from "@/lib/key-plans";
import { brasiliaUsageDate } from "@/lib/account-activity";

describe("Franquia real dos planos", () => {
  it.each([
    ["cc_monthly_pro", 15_000_000], ["cc_monthly_max", 25_000_000],
    ["cc_monthly_enterprise", 35_000_000], ["cc_monthly_teams", 50_000_000],
    ["cc_monthly_gpt_pro", 15_000_000], ["cc_monthly_gpt_max", 25_000_000],
    ["cc_monthly_gpt_enterprise", 35_000_000], ["cc_monthly_gpt_teams", 50_000_000],
    ["cc_mensal_5x", 25_000_000], ["cc_mensal_20x", 50_000_000],
  ])("%s aplica %i tokens por dia", (code, limit) => {
    expect(keyPlanDailyLimit(String(code))).toBe(limit);
  });
  it("Max usa o consumo de hoje, não o pacote cumulativo antigo", () => {
    expect(keyPlanBalance("cc_monthly_max", 1_000, 40_000_000, 3_000_000)).toEqual({ limit: 25_000_000, used: 3_000_000, remaining: 22_000_000, daily: true });
  });
  it("Trocar Max por Pro preserva o consumo do dia", () => {
    expect(keyPlanBalance("cc_monthly_pro", 1_000, 40_000_000, 16_000_000).remaining).toBe(0);
  });
  it("O dia só vira à meia-noite de Brasília", () => {
    expect(brasiliaUsageDate(new Date("2026-12-11T02:59:59Z"))).toBe("2026-12-10");
    expect(brasiliaUsageDate(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
    expect(keyPlanBalance("cc_monthly_max", 1_000, 40_000_000, 0).remaining).toBe(25_000_000);
  });
  it("Pacotes Tokens mantêm consumo acumulado e não renovam por dia", () => {
    expect(keyPlanBalance("tokens", 30_000_000, 12_000_000, 2_000_000)).toEqual({ limit: 30_000_000, used: 12_000_000, remaining: 18_000_000, daily: false });
    expect(keyPlanBalance("tokens", null, 40_000_000, 0).remaining).toBeNull();
  });
  it("Não libera saldo para plano desconhecido", () => {
    expect(keyPlanBalance("desconhecido", null, 0, 0).remaining).toBe(0);
  });
});
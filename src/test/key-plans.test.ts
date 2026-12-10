import { describe, expect, it } from "vitest";
import { modelsForKeyPlan, keyPlanSchema } from "@/lib/key-plans";

const names = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1", "claude-fable-5-2", "gpt-6-luna", "gpt-6-sol", "gpt-6-1-terra", "gpt-6-1-sol", "gpt-6-astra", "deepseek-v4-1-flash", "gemini-4-argon"];
const combos = names.map((name) => ({ name, enabled: true }));
const pro = ["claude-haiku-5-5", "claude-sonnet-5-5"];
const max = [...pro, "claude-opus-5-5", "claude-fable-5-1"];
const enterprise = [...max, "gpt-6-astra"];
const gptPro = ["gpt-6-luna", "gpt-6-sol"];
const gptMax = [...gptPro, "gpt-6-1-terra", "gpt-6-1-sol"];

describe("Cada chave só tem os modelos do próprio plano", () => {
  it.each([
    ["cc_monthly_pro", pro], ["cc_monthly_max", max],
    ["cc_monthly_enterprise", enterprise], ["cc_monthly_teams", [...enterprise, "claude-fable-5-2"]],
    ["cc_monthly_gpt_pro", gptPro], ["cc_monthly_gpt_max", gptMax],
    ["cc_monthly_gpt_enterprise", [...gptMax, "gpt-6-astra"]],
  ] as const)("%s respeita os modelos do card e a herança dos planos anteriores", (code, expected) => {
    expect(modelsForKeyPlan(code, combos).sort()).toEqual([...expected].sort());
  });
  it("GPT Teams inclui somente GPT, inclusive novos combos ativos", () => {
    expect(modelsForKeyPlan("cc_monthly_gpt_teams", [...combos, { name: "gpt-futuro", enabled: true }])).toEqual([...names.filter((name) => name.startsWith("gpt-")), "gpt-futuro"]);
  });
  it.each(["cc_mensal_5x", "cc_mensal_20x"])("%s inclui Claude e GPT sem liberar outras famílias", (code) => {
    expect(modelsForKeyPlan(code, combos)).toEqual(names.filter((name) => /^(claude|gpt)-/.test(name)));
  });
  it("Tokens preserva o acesso aos combos ativos das chaves antigas", () => {
    expect(modelsForKeyPlan("tokens", combos)).toEqual(names);
  });
  it("Nunca troca versões ausentes por modelos diferentes", () => {
    expect(modelsForKeyPlan("cc_monthly_gpt_max", [{ name: "gpt-6-terra", enabled: true }])).toEqual([]);
    expect(modelsForKeyPlan("cc_monthly_max", [{ name: "claude-fable-5-2", enabled: true }])).toEqual([]);
  });
  it("Não expõe combos desligados", () => {
    expect(modelsForKeyPlan("cc_monthly_pro", [{ name: "claude-haiku-5-5", enabled: false }])).toEqual([]);
  });
  it("Planos inválidos ou catálogo vazio não liberam todos os modelos", () => {
    expect(keyPlanSchema.safeParse("desconhecido").success).toBe(false);
    expect(modelsForKeyPlan("desconhecido", combos)).toEqual([]);
    expect(modelsForKeyPlan("cc_monthly_pro", [])).toEqual([]);
  });
});
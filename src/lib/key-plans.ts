import { z } from "zod";
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS } from "./plans";

export const keyPlanSchema = z.enum([
  "tokens", "cc_monthly_pro", "cc_monthly_max", "cc_monthly_enterprise", "cc_monthly_teams",
  "cc_monthly_gpt_pro", "cc_monthly_gpt_max", "cc_monthly_gpt_enterprise", "cc_monthly_gpt_teams",
  "cc_mensal_5x", "cc_mensal_20x",
]);
export type KeyPlanCode = z.infer<typeof keyPlanSchema>;

export const KEY_PLAN_OPTIONS = [
  { code: "tokens", label: "Tokens — pacote sem prazo" },
  ...MONTHLY_PLANS.map((plan) => ({ code: plan.code, label: `Mensal — ${plan.name}` })),
  ...GPT_PLANS.map((plan) => ({ code: plan.code, label: plan.name })),
  ...COMBO_PLANS.map((plan) => ({ code: plan.code, label: plan.size })),
];

// Exact combo identifiers, not upstream aliases or guesses about model versions.
const CLAUDE_PRO = ["claude-haiku-5-5", "claude-sonnet-5-5"];
const CLAUDE_MAX = [...CLAUDE_PRO, "claude-opus-5-5", "claude-fable-5-1"];
const CLAUDE_ENTERPRISE = [...CLAUDE_MAX, "gpt-6-astra"];
const GPT_PRO = ["gpt-6-luna", "gpt-6-sol"];
const GPT_MAX = [...GPT_PRO, "gpt-6-1-terra", "gpt-6-1-sol"];
const FIXED_MODELS: Partial<Record<KeyPlanCode, readonly string[]>> = {
  cc_monthly_pro: CLAUDE_PRO,
  cc_monthly_max: CLAUDE_MAX,
  cc_monthly_enterprise: CLAUDE_ENTERPRISE,
  cc_monthly_teams: [...CLAUDE_ENTERPRISE, "claude-fable-5-2"],
  cc_monthly_gpt_pro: GPT_PRO,
  cc_monthly_gpt_max: GPT_MAX,
  cc_monthly_gpt_enterprise: [...GPT_MAX, "gpt-6-astra"],
};

export function keyPlanLabel(code: string): string {
  return KEY_PLAN_OPTIONS.find((option) => option.code === code)?.label ?? "Plano não reconhecido";
}

/** Presentation uses the same catalog amounts enforced by the database. */
export function keyPlanDailyLimit(code: string): number | null {
  return [...MONTHLY_PLANS, ...GPT_PLANS, ...COMBO_PLANS].find((plan) => plan.code === code)?.dailyTokenLimit ?? null;
}

export function keyPlanBalance(code: string, cumulativeLimit: number | null, total: number, dailyTotal: number) {
  const valid = keyPlanSchema.safeParse(code).success;
  const daily = valid && code !== "tokens";
  const limit = valid ? daily ? keyPlanDailyLimit(code) : cumulativeLimit : 0;
  const used = daily ? dailyTotal : total;
  return { limit, used, remaining: limit === null ? null : Math.max(0, limit - used), daily };
}

/** Intersect with the owner's enabled combos; an invalid or empty result never grants all models. */
export function modelsForKeyPlan(code: string, combos: readonly { name: string; enabled: boolean }[]): string[] {
  const parsed = keyPlanSchema.safeParse(code);
  if (!parsed.success) return [];
  const names = [...new Set(combos.filter((combo) => combo.enabled).map((combo) => combo.name))];
  if (parsed.data === "tokens") return names;
  if (parsed.data === "cc_monthly_gpt_teams") return names.filter((name) => /^gpt(?:[-._/]|$)/i.test(name));
  if (parsed.data === "cc_mensal_5x" || parsed.data === "cc_mensal_20x") {
    return names.filter((name) => /^(?:claude|gpt)(?:[-._/]|$)/i.test(name));
  }
  const permitted = FIXED_MODELS[parsed.data] ?? [];
  return names.filter((name) => permitted.includes(name));
}
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS, TOKEN_PLANS_PRO } from "./plans";
import type { KeyPlanCode } from "./key-plans";

export type CheckoutPlan = { code: string; label: string; priceCents: number; keyPlan: KeyPlanCode; tokenLimit: number | null; days: number | null };

/** Every plan that can be paid online, priced from the Tokens Pro catalog (never from the browser). */
export const CHECKOUT_PLANS: CheckoutPlan[] = [
  ...TOKEN_PLANS_PRO.filter((p) => p.priceCents !== null).map((p) => ({
    code: p.code, label: `${p.size} de tokens`, priceCents: p.priceCents as number, keyPlan: "tokens" as const,
    tokenLimit: Number(p.code.replace(/\D/g, "")) * 1_000_000, days: null,
  })),
  ...[...MONTHLY_PLANS, ...GPT_PLANS].map((p) => ({ code: p.code, label: p.name, priceCents: p.priceCents, keyPlan: p.code as KeyPlanCode, tokenLimit: null, days: 30 })),
  ...COMBO_PLANS.map((p) => ({ code: p.code, label: p.size, priceCents: p.priceCents as number, keyPlan: p.code as KeyPlanCode, tokenLimit: null, days: 30 })),
];

export function checkoutPlan(code: string) {
  return CHECKOUT_PLANS.find((p) => p.code === code) ?? null;
}

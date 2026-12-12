/** Plans mirrored from cloudnexapro.site (same names, prices and descriptions). Prices in cents. */
export type PlanTab = "tokens" | "mensal" | "gpt" | "combo";

export type TokenPlan = { code: string; title: string; size: string; priceCents: number | null; detail: string; action: string; items?: readonly string[]; best?: boolean; dailyTokenLimit?: number; unit?: string; badge?: string };
export type MonthlyPlan = { code: string; name: string; priceCents: number; dailyTokenLimit: number; originalCents?: number; badge?: string; description: string; items: string[]; featured?: boolean };

export const PLAN_TABS: { id: PlanTab; label: string }[] = [
  { id: "tokens", label: "Tokens" },
  { id: "mensal", label: "Mensal" },
  { id: "gpt", label: "GPT" },
  { id: "combo", label: "Combo" },
];

/** Token package sizes configured in the panel (key creation / limit shortcuts). Single source of truth. */
export const TOKEN_PACKAGE_SIZES = [30_000_000, 50_000_000, 100_000_000, 150_000_000, 200_000_000, 250_000_000] as const;

/** GG Max prices per package size, in cents (shown on /planos). Sizes without a price show "Sob consulta". */
const TOKEN_PRICES_CENTS: Partial<Record<number, number>> = {
  30_000_000: 1990,
  50_000_000: 3490,
  100_000_000: 4490,
  150_000_000: 4990,
  200_000_000: 5490,
  250_000_000: 5990,
};

/** Tokens Pro prices per package size, in cents (shown on /tokens-pro). Set by Gabriel on 2026-12-12. */
const TOKEN_PRO_PRICES_CENTS: Partial<Record<number, number>> = {
  30_000_000: 2990,
  50_000_000: 3990,
  100_000_000: 4990,
  150_000_000: 6490,
  200_000_000: 7990,
  250_000_000: 9990,
};

const TOKEN_PLAN_ITEMS = [
  "Opus 5.5, Sonnet 5, Fable 5.1",
  "1M contexto em todos os modelos",
  "Claude Code e OpenCode",
  "Consumo no seu painel",
  "Entrega após aprovação",
  "Suporte em português",
] as const;

/** Builds the six token cards from one price table; sizes without a price show "Sob consulta". */
function buildTokenPlans(prices: Partial<Record<number, number>>): TokenPlan[] {
  return TOKEN_PACKAGE_SIZES.map((size) => {
    const millions = size / 1_000_000;
    const priceCents = prices[size] ?? null;
    return {
      code: `tokens_${millions}m`,
      title: "SEM PRAZO",
      size: `${millions} MILHÕES`,
      priceCents,
      detail: priceCents === null ? "Valor sob consulta" : `≈ R$ ${(priceCents / 100 / millions).toFixed(2).replace(".", ",")} por milhão`,
      action: "Contratar plano",
      items: TOKEN_PLAN_ITEMS,
      unit: "de tokens",
      best: size === TOKEN_PACKAGE_SIZES[TOKEN_PACKAGE_SIZES.length - 1],
    };
  });
}

/** Token packages sold by GG Max: the catalog of /planos. */
export const TOKEN_PLANS: TokenPlan[] = buildTokenPlans(TOKEN_PRICES_CENTS);

/** Token packages sold by Tokens Pro: the catalog of /tokens-pro and of the client panel. */
export const TOKEN_PLANS_PRO: TokenPlan[] = buildTokenPlans(TOKEN_PRO_PRICES_CENTS);

/** Combo cards list only the combo's own rolling allowance rule. */
const COMBO_ITEMS = ["Franquia por dia; saldo restante continua sem acúmulo"] as const;

/** Combo plans: the owner sets each one's daily token allowance; the card text derives from it. */
const COMBO_DEFS: { code: string; size: string; priceCents: number; dailyTokenLimit: number; action: string; best?: boolean; badge?: string }[] = [
  { code: "cc_mensal_5x", size: "Claude + GPT 5X", priceCents: 9990, dailyTokenLimit: 25_000_000, action: "ESCOLHER 5X" },
  { code: "cc_mensal_20x", size: "Claude + GPT 20X", priceCents: 14990, dailyTokenLimit: 50_000_000, action: "ESCOLHER 20X", best: true, badge: "MELHOR VALOR" },
];

export const COMBO_PLANS: TokenPlan[] = COMBO_DEFS.map((combo) => ({
  code: combo.code,
  title: "MENSAL",
  size: combo.size,
  priceCents: combo.priceCents,
  dailyTokenLimit: combo.dailyTokenLimit,
  detail: `Até ${combo.dailyTokenLimit / 1_000_000} milhões de tokens por dia`,
  action: combo.action,
  items: COMBO_ITEMS,
  ...(combo.best === undefined ? {} : { best: combo.best }),
  ...(combo.badge === undefined ? {} : { badge: combo.badge }),
}));

const PC = ["Acesso pelo computador e navegador", "Claude Code e OpenCode", "Consumo no seu painel"];

export const MONTHLY_PLANS: MonthlyPlan[] = [
  { code: "cc_monthly_pro", name: "Pro", dailyTokenLimit: 15_000_000, priceCents: 4990, badge: "DESTAQUE", featured: true, description: "Para quem usa IA no trabalho e nos estudos.", items: ["Claude Haiku 5.5", "Claude Sonnet 5.5", "1M contexto em todos os modelos", "Resposta rápida, sem fila de espera", ...PC, "Suporte por e-mail"] },
  { code: "cc_monthly_max", name: "Max", dailyTokenLimit: 25_000_000, priceCents: 9990, description: "Para projetos maiores e uma rotina intensa com IA.", items: ["Tudo do plano Pro", "Claude Opus 5.5", "Claude Fable 5.1", "1M contexto em todos os modelos", "20 RPM, com controle de spam", ...PC, "Suporte via Whatsapp"] },
  { code: "cc_monthly_enterprise", name: "Enterprise", dailyTokenLimit: 35_000_000, priceCents: 14990, originalCents: 99900, description: "Para operações profissionais e equipes em crescimento.", items: ["Tudo do plano Max", "GPT-6 Astra", "1M contexto em todos os modelos", "25 RPM — demanda altíssima", "Máxima velocidade de resposta", ...PC, "Suporte VIP"] },
  { code: "cc_monthly_teams", name: "Teams", dailyTokenLimit: 50_000_000, priceCents: 19990, originalCents: 199990, description: "Para empresas com alta demanda e projetos em equipe.", items: ["Tudo do plano Enterprise", "Claude Fable 5.2, exclusivo Teams", "1M contexto em todos os modelos", "30 RPM — demanda altíssima", "Ultra velocidade nas respostas", ...PC, "Suporte prioritário"] },
];

export const GPT_PLANS: MonthlyPlan[] = [
  { code: "cc_monthly_gpt_pro", name: "GPT Pro", dailyTokenLimit: 15_000_000, priceCents: 4990, badge: "DESTAQUE", featured: true, description: "Para quem usa IA no trabalho e nos estudos.", items: ["GPT-6 Luna", "GPT-6 Sol", "Resposta rápida, sem fila de espera", ...PC, "Suporte por e-mail"] },
  { code: "cc_monthly_gpt_max", name: "GPT Max", dailyTokenLimit: 25_000_000, priceCents: 9990, description: "Para projetos maiores e uma rotina intensa com IA.", items: ["Tudo do plano Pro", "GPT-6.1 Terra", "GPT-6.1 Sol", "20 RPM, com controle de spam", ...PC, "Suporte via Whatsapp"] },
  { code: "cc_monthly_gpt_enterprise", name: "GPT Enterprise", dailyTokenLimit: 35_000_000, priceCents: 14990, originalCents: 45000, badge: "BLACK FRIDAY", description: "Para operações profissionais e equipes em crescimento.", items: ["Tudo do plano Max", "GPT-6 Astra", "1M contexto em todos os modelos", "25 RPM — demanda altíssima", "Máxima velocidade de resposta", ...PC, "Suporte VIP"] },
  { code: "cc_monthly_gpt_teams", name: "GPT Teams", dailyTokenLimit: 50_000_000, priceCents: 19990, originalCents: 99990, badge: "BLACK FRIDAY", description: "Para empresas com alta demanda e projetos em equipe.", items: ["Tudo do plano Enterprise", "Todos os modelos GPT, inclusive os novos", "1M contexto em todos os modelos", "30 RPM — demanda altíssima", "Ultra velocidade nas respostas", ...PC, "Suporte prioritário"] },
];

export const PLANS_CONTACT_URL = "https://chat.whatsapp.com/EVdOAcdCyRlBQKfA0PkK9O?s=cl&p=a&iam=2";
export const PLANS_PURCHASE_URL = "https://wa.me/message/BYSDMLHYTA6EA1";

/** WhatsApp number that receives plan orders, with country code and no symbols (e.g. "5511999998888"). */
const PLANS_WHATSAPP_NUMBER = "5521998816461";

/** True when the plan renews monthly: subscriptions and combos carry a daily token allowance. */
function isMonthlyPlan(plan: TokenPlan | MonthlyPlan) {
  return "name" in plan || plan.dailyTokenLimit !== undefined;
}

/** Order text sent to WhatsApp when the client clicks the plan button. */
export function planPurchaseMessage(plan: TokenPlan | MonthlyPlan): string {
  const name = "name" in plan ? plan.name : `${plan.size}${plan.unit ? ` ${plan.unit}` : ""}`;
  const price = plan.priceCents === null
    ? "valor sob consulta"
    : `R$ ${formatPlanPrice(plan.priceCents)}${isMonthlyPlan(plan) ? "/mês" : ""}`;
  return `Gostaria de comprar o pacote: ${name} — ${price}`;
}

/** Purchase link with the order text pre-filled; falls back to the plain link until the number is set. */
export function planPurchaseUrl(plan: TokenPlan | MonthlyPlan): string {
  if (!PLANS_WHATSAPP_NUMBER) return PLANS_PURCHASE_URL;
  return `https://wa.me/${PLANS_WHATSAPP_NUMBER}?text=${encodeURIComponent(planPurchaseMessage(plan))}`;
}

/** Support link with a free-text question pre-filled for the attendant. */
export function plansSupportUrl(question: string): string {
  if (!PLANS_WHATSAPP_NUMBER) return PLANS_CONTACT_URL;
  return `https://wa.me/${PLANS_WHATSAPP_NUMBER}?text=${encodeURIComponent(question)}`;
}

export function formatPlanPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

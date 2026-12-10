/** Plans mirrored from cloudnexapro.site (same names, prices and descriptions). Prices in cents. */
export type PlanTab = "tokens" | "mensal" | "gpt" | "combo";

export type TokenPlan = { code: string; title: string; size: string; priceCents: number; detail: string; action: string; best?: boolean };
export type MonthlyPlan = { code: string; name: string; priceCents: number; originalCents?: number; badge?: string; description: string; items: string[]; featured?: boolean };

export const PLAN_TABS: { id: PlanTab; label: string }[] = [
  { id: "tokens", label: "Tokens" },
  { id: "mensal", label: "Mensal" },
  { id: "gpt", label: "GPT" },
  { id: "combo", label: "Combo" },
];

export const TOKEN_PLANS: TokenPlan[] = [
  { code: "cc_ess_50m", title: "SEM PRAZO", size: "30 MILHÕES", priceCents: 1990, detail: "≈ R$ 0,60 por milhão", action: "LEVAR 30 MILHÕES" },
  { code: "cc_ess_100m", title: "SEM PRAZO", size: "50 MILHÕES", priceCents: 3490, detail: "≈ R$ 0,53 por milhão", action: "LEVAR 50 MILHÕES" },
  { code: "cc_ess_250m", title: "SEM PRAZO", size: "250 MILHÕES", priceCents: 5990, detail: "≈ R$ 0,44 por milhão", action: "LEVAR 250 MILHÕES" },
  { code: "cc_ess_500m", title: "SEM PRAZO", size: "500 MILHÕES", priceCents: 18499, detail: "≈ R$ 0,37 por milhão", action: "LEVAR 500 MILHÕES" },
  { code: "cc_ess_750m", title: "SEM PRAZO", size: "750 MILHÕES", priceCents: 24999, detail: "≈ R$ 0,33 por milhão", action: "LEVAR 750 MILHÕES" },
  { code: "cc_ess_1b", title: "SEM PRAZO", size: "1 BILHÃO", priceCents: 29999, detail: "≈ R$ 0,30 por milhão", action: "LEVAR 1 BILHÃO", best: true },
];

export const COMBO_PLANS: TokenPlan[] = [
  { code: "cc_mensal_5x", title: "MENSAL", size: "Claude + GPT 5X", priceCents: 14990, detail: "Até 250 milhões de tokens por dia", action: "ESCOLHER 5X" },
  { code: "cc_mensal_20x", title: "MENSAL", size: "Claude + GPT 20X", priceCents: 20990, detail: "Até 500 milhões de tokens por dia", action: "ESCOLHER 20X", best: true },
];

const PC = ["Acesso pelo computador e navegador", "Claude Code e OpenCode", "Consumo no seu painel"];

export const MONTHLY_PLANS: MonthlyPlan[] = [
  { code: "cc_monthly_pro", name: "Pro", priceCents: 8990, badge: "DESTAQUE", featured: true, description: "Para quem usa IA no trabalho e nos estudos.", items: ["Claude Haiku 5.5", "Claude Sonnet 5.5", "DeepSeek V4.1 Flash", "1M contexto em todos os modelos", "Resposta rápida, sem fila de espera", ...PC, "Suporte por e-mail"] },
  { code: "cc_monthly_max", name: "Max", priceCents: 16490, description: "Para projetos maiores e uma rotina intensa com IA.", items: ["Tudo do plano Pro", "Claude Opus 5.5", "Claude Fable 5.1", "1M contexto em todos os modelos", "20 RPM, com controle de spam", ...PC, "Suporte via Whatsapp"] },
  { code: "cc_monthly_enterprise", name: "Enterprise", priceCents: 65000, originalCents: 99900, description: "Para operações profissionais e equipes em crescimento.", items: ["Tudo do plano Max", "GPT-6 Astra", "Gemini 4 Argon", "1M contexto em todos os modelos", "25 RPM — demanda altíssima", "Máxima velocidade de resposta", ...PC, "Suporte VIP"] },
  { code: "cc_monthly_teams", name: "Teams", priceCents: 145000, originalCents: 199990, description: "Para empresas com alta demanda e projetos em equipe.", items: ["Tudo do plano Enterprise", "Claude Fable 5.2, exclusivo Teams", "1M contexto em todos os modelos", "30 RPM — demanda altíssima", "Ultra velocidade nas respostas", ...PC, "Suporte prioritário"] },
];

export const GPT_PLANS: MonthlyPlan[] = [
  { code: "cc_monthly_gpt_pro", name: "GPT Pro", priceCents: 8990, badge: "DESTAQUE", featured: true, description: "Para quem usa IA no trabalho e nos estudos.", items: ["GPT-6 Luna", "GPT-6 Sol", "Resposta rápida, sem fila de espera", ...PC, "Suporte por e-mail"] },
  { code: "cc_monthly_gpt_max", name: "GPT Max", priceCents: 16490, description: "Para projetos maiores e uma rotina intensa com IA.", items: ["Tudo do plano Pro", "GPT-6.1 Terra", "GPT-6.1 Sol", "20 RPM, com controle de spam", ...PC, "Suporte via Whatsapp"] },
  { code: "cc_monthly_gpt_enterprise", name: "GPT Enterprise", priceCents: 18000, originalCents: 45000, badge: "BLACK FRIDAY", description: "Para operações profissionais e equipes em crescimento.", items: ["Tudo do plano Max", "GPT-6 Astra", "1M contexto em todos os modelos", "25 RPM — demanda altíssima", "Máxima velocidade de resposta", ...PC, "Suporte VIP"] },
  { code: "cc_monthly_gpt_teams", name: "GPT Teams", priceCents: 28990, originalCents: 99990, badge: "BLACK FRIDAY", description: "Para empresas com alta demanda e projetos em equipe.", items: ["Tudo do plano Enterprise", "Todos os modelos GPT, inclusive os novos", "1M contexto em todos os modelos", "30 RPM — demanda altíssima", "Ultra velocidade nas respostas", ...PC, "Suporte prioritário"] },
];

export const PLANS_CONTACT_URL = "https://chat.whatsapp.com/EVdOAcdCyRlBQKfA0PkK9O?s=cl&p=a&iam=2";

export function formatPlanPrice(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

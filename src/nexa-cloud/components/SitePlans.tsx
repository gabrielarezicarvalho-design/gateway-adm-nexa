import { Button } from '@/components/ui/button';
import { MonthlyPlanCards } from '@/nexa-cloud/components/MonthlyPlanCards';
import { MONTHLY_PLAN_FAMILY } from '@/nexa-cloud/lib/plan-models';
import { gptMonthlyPlanPreviews, monthlyPlanPreviews } from '@/nexa-cloud/lib/monthly-plan-preview';
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { BRL_TO_EUR } from '@/nexa-cloud/lib/eur-rate';
import { familyPriceCents, type ModelFamily } from '@/nexa-cloud/lib/model-family';
import { useLang } from '@/nexa-cloud/lib/i18n';
import { ArrowRight, Check } from 'lucide-react';
import ess30Asset from "../assets/nexus/essencial-30m-nexa.jpg.asset.json";
import ess50Asset from "../assets/nexus/essencial-50m-nexa.jpg.asset.json";
import ess250 from "../assets/nexus/essencial-250m-v-MNDfGA.webp";
import ess500 from "../assets/nexus/essencial-500m-DXGa6c95.webp";
import ess750 from "../assets/nexus/essencial-750m-Ci9Kp4TZ.webp";
import ess1b from "../assets/nexus/essencial-1b-DYlk2eVG.webp";
import unlimited30Asset from "../assets/nexus/ilimitado-30d-nexa.png.asset.json";

const ess30 = ess30Asset.url;
const ess50 = ess50Asset.url;
const unlimited30 = unlimited30Asset.url;

type Plan = { image: string; title: string; price: string; detail: string; action: string; href: string; best?: boolean; old?: string | undefined; discount?: string | undefined; badge?: string | undefined };

const tokenPlans: Plan[] = [
  { image: ess30, title: "30 MILHÕES · SEM PRAZO", price: "29,99", detail: "≈ R$ 1,00 por milhão", action: "LEVAR 30 MILHÕES", href: "https://nexxus-pro.online/checkout?plan=cc_ess_50m" },
  { image: ess50, title: "50 MILHÕES · SEM PRAZO", price: "52,99", detail: "≈ R$ 1,06 por milhão", action: "LEVAR 50 MILHÕES", href: "https://nexxus-pro.online/checkout?plan=cc_ess_100m" },
  { image: ess250, title: "250 MILHÕES · SEM PRAZO", price: "109,99", detail: "≈ R$ 0,44 por milhão", action: "LEVAR 250 MILHÕES", href: "https://nexxus-pro.online/checkout?plan=cc_ess_250m" },
  { image: ess500, title: "500 MILHÕES · SEM PRAZO", price: "184,99", detail: "≈ R$ 0,37 por milhão", action: "LEVAR 500 MILHÕES", href: "https://nexxus-pro.online/checkout?plan=cc_ess_500m" },
  { image: ess750, title: "750 MILHÕES · SEM PRAZO", price: "249,99", detail: "≈ R$ 0,33 por milhão", action: "LEVAR 750 MILHÕES", href: "https://nexxus-pro.online/checkout?plan=cc_ess_750m" },
  { image: ess1b, title: "1 BILHÃO · SEM PRAZO", price: "299,99", detail: "≈ R$ 0,30 por milhão", action: "LEVAR 1 BILHÃO", href: "https://nexxus-pro.online/checkout?plan=cc_ess_1b", best: true },
];

const unlimitedPlans: Plan[] = [
  { image: unlimited30, title: "5X · MENSAL", price: "149,90", detail: "Até 250 milhões de tokens por dia", action: "ESCOLHER 5X", href: "https://checkout.local/?plan=cc_mensal_5x" },
  { image: unlimited30, title: "20X · MENSAL", price: "209,90", detail: "Até 500 milhões de tokens por dia", action: "ESCOLHER 20X", href: "https://checkout.local/?plan=cc_mensal_20x", best: true },
];

const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useLivePlans() {
  return { tokens: tokenPlans, unlimited: unlimitedPlans };
}

const PLAN_MODELS = {
  claude: ["Opus 5.5", "Sonnet 5", "Fable 5.1"],
  openai: ["Astra 6", "Terra 5.6", "Luna 5.6"],
};

const DAILY_LIMIT_LABEL: Record<string, string> = {
  cc_mensal_5x: "250 milhões de tokens diários",
  cc_mensal_20x: "500 milhões de tokens diários",
};

function PlanCard({ plan, onBuy, byPeriod, family }: { plan: Plan; onBuy: (plan: Plan) => void; byPeriod: boolean; family: ModelFamily }) {
  const { t } = useLang();
  const parts = plan.title.split(" · ");
  const includedModels = family === "combo" ? [...PLAN_MODELS.claude, ...PLAN_MODELS.openai] : PLAN_MODELS[family];
  const planCode = /[?&]plan=([^&]+)/.exec(plan.href)?.[1] ?? "";
  const dailyLimit = byPeriod ? DAILY_LIMIT_LABEL[planCode] : undefined;
  const familyPrefix = family === "claude" ? "Claude" : family === "openai" ? "GPT" : "Claude + GPT";
  const sizeLabel = byPeriod ? `${familyPrefix} ${parts[0]}` : parts[0];
  return <article className={`plan-card${plan.best ? " best" : ""}`}>
    <div className="plan-body"><span className="gateway-plan-tag">{plan.best ? t("MELHOR VALOR") : "TOKENS PRO"}</span><h3>{parts[1] || t('ACESSO À API')}</h3><div className={`gateway-plan-size${byPeriod && family === "combo" ? " gateway-plan-size--combo" : ""}`}>{sizeLabel} <small>{t(byPeriod ? "de acesso" : "de tokens")}</small></div><div className="price"><small>R$</small>{plan.price}</div>
      {plan.old ? <><p className="deal"><s>{plan.old}</s> <b>{plan.discount}</b></p><p>{plan.detail}</p></> : <p>{plan.detail || t('Pagamento único via PIX')}</p>}
      <div className="mt-4">
        <span className="text-xs font-semibold text-foreground">{t("Modelos incluídos")}</span>
        <ul className="gateway-plan-checks"><li><Check size={12} /> {includedModels.join(", ")}</li>{dailyLimit ? <li><Check size={12} /> {t(dailyLimit)}</li> : null}{byPeriod ? null : <li><Check size={12} /> {t("1M contexto em todos os modelos")}</li>}<li><Check size={12} /> {t("Claude Code e OpenCode")}</li><li><Check size={12} /> {t("Consumo no seu painel")}</li><li><Check size={12} /> {t("Entrega após aprovação")}</li><li><Check size={12} /> {t("Suporte em português")}</li></ul>
      </div>
      <Button type="button" className="buy-button" onClick={() => onBuy(plan)}>{t("Contratar plano")} <ArrowRight size={13} /></Button>
    </div>
  </article>;
}

export function SitePlans() {
  const [tab, setTab] = useState<'tokens' | 'mensal' | 'gpt' | 'combo'>('mensal');
  const { tokens, unlimited } = useLivePlans();
  const navigate = useNavigate();
  // Replica: os botões levam à página de planos deste site.
  const openCheckout = (_plan: Plan, _fam: ModelFamily) => { void navigate({ to: "/planos" }); };
  const priced = (plan: Plan): Plan => {
    const cents = Math.round(Number(plan.price.replace(/\./g, '').replace(',', '.')) * 100) || 0;
    return { ...plan, price: brl(familyPriceCents('combo', cents)), old: undefined, discount: undefined };
  };
  return <>
    <div className="gateway-price-tabs" aria-label="Tipos de plano">{([['tokens', 'Tokens'], ['mensal', 'Mensal'], ['gpt', 'GPT'], ['combo', 'Combo']] as const).map(([id, label]) => <Button key={id} variant="ghost" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</Button>)}</div>
    {tab === 'tokens'
      ? <div className="token-grid">{tokens.map(plan => <PlanCard key={plan.href} plan={plan} family="claude" onBuy={p => openCheckout(p, 'claude')} byPeriod={false} />)}</div>
      : tab === 'combo'
      ? <div className="token-grid token-grid--pair">{unlimited.map(plan => <PlanCard key={plan.href} plan={priced(plan)} family="combo" onBuy={p => openCheckout(p, 'combo')} byPeriod />)}</div>
      : <MonthlyPlanCards key={tab} previews={tab === 'gpt' ? gptMonthlyPlanPreviews : monthlyPlanPreviews} onBuy={p => openCheckout({ image: '', title: `MENSAL · ${p.name.toUpperCase()}`, price: brl(p.priceCents), detail: '', action: 'Assinar', badge: p.badge || undefined, href: `https://checkout.local/?plan=${p.code}` }, MONTHLY_PLAN_FAMILY[p.code] ?? 'claude')} />}
  </>;
}

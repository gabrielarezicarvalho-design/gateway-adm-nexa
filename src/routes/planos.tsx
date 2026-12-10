import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TokenPackageCard } from "@/components/gateway/TokenPackageCard";
import { cn } from "@/lib/utils";
import {
  COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS, PLAN_TABS, PLANS_CONTACT_URL, TOKEN_PLANS,
  formatPlanPrice, planPurchaseUrl, type MonthlyPlan, type PlanTab, type TokenPlan,
} from "@/lib/plans";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos — Tokens Gateway" },
      { name: "description", content: "Planos por tokens, mensais, GPT e combo para Claude Code e OpenCode." },
      { property: "og:title", content: "Planos — Tokens Gateway" },
      { property: "og:description", content: "Planos por tokens, mensais, GPT e combo para Claude Code e OpenCode." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlansPage,
});

function PlansPage() {
  const [tab, setTab] = useState<PlanTab>("tokens");
  return (
    <main className="grid-bg min-h-screen px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Button asChild variant="ghost" size="sm" className="font-mono">
          <Link to="/"><ArrowLeft /> início</Link>
        </Button>
        <header className="mt-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Um plano para cada próximo passo.</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight md:text-6xl">
            Qual o tamanho<br />
            da sua <span className="text-primary">próxima ideia?</span>
          </h1>
          <p className="mt-3 text-muted-foreground">Escolha seu acesso. Cada plano inclui os modelos indicados no seu card.</p>
        </header>
        <div role="tablist" aria-label="Tipos de plano" className="mx-auto mt-8 flex w-fit flex-wrap justify-center gap-1 rounded-full border bg-card p-1">
          {PLAN_TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={cn("rounded-full px-5 py-2 font-mono text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              {t.label}
            </button>
          ))}
        </div>
        <div key={tab} className="client-panel-enter mt-8">
          {tab === "tokens" && <TokenGrid plans={TOKEN_PLANS} unit="de tokens" />}
          {tab === "combo" && <TokenGrid plans={COMBO_PLANS} unit="de acesso" />}
          {tab === "mensal" && <MonthlyGrid plans={MONTHLY_PLANS} />}
          {tab === "gpt" && <MonthlyGrid plans={GPT_PLANS} />}
        </div>
        <p className="mx-auto mt-8 max-w-3xl text-center text-xs text-muted-foreground">
          Planos mensais Claude e GPT: 30 dias a partir da emissão da chave. Pro, Max, Enterprise e Teams têm a quantidade diária de tokens indicada em cada plano. Combo 5x e 20x: limite diário de tokens, renovado à meia-noite (horário de Brasília).
        </p>
        <p className="mt-4 text-center text-sm">
          Quer testar antes? <a href={PLANS_CONTACT_URL} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">Fale com a equipe</a>
        </p>
      </div>
    </main>
  );
}

function TokenGrid({ plans, unit }: { plans: TokenPlan[]; unit: string }) {
  return (
    <div className={cn("grid grid-cols-1 items-start gap-4 sm:grid-cols-2", plans.length > 2 ? "lg:grid-cols-3" : "mx-auto max-w-3xl", unit === "de tokens" && "mx-auto max-w-[820px]")}>
      {plans.map((p) => unit === "de tokens" ? <TokenPackageCard key={p.code} plan={p} /> : (
        <article key={p.code} className={cn("flex flex-col rounded-2xl border bg-card p-6 transition-transform hover:-translate-y-1", p.best && "border-primary shadow-[var(--glow)]")}>
          <span className="w-fit rounded-full bg-primary/10 px-3 py-1 font-mono text-[11px] text-primary">{p.best ? "MELHOR VALOR" : "TOKENS GATEWAY"}</span>
          <h3 className="mt-4 font-mono text-xs text-muted-foreground">{p.title}</h3>
          <p className="mt-1 font-display text-3xl font-bold">{p.size} <small className="text-sm font-normal text-muted-foreground">{unit}</small></p>
          <p className="mt-4 font-mono text-4xl font-semibold">{p.priceCents === null ? <span className="text-2xl">Sob consulta</span> : <><small className="text-base">R$</small> {formatPlanPrice(p.priceCents)}</>}</p>
          <p className="mt-1 text-sm text-muted-foreground">{p.detail}</p>
          <Button asChild className="mt-6 w-full font-mono" variant={p.best ? "default" : "outline"}>
            <a href={planPurchaseUrl(p)} target="_blank" rel="noreferrer">{p.action}</a>
          </Button>
        </article>
      ))}
    </div>
  );
}

function MonthlyGrid({ plans }: { plans: MonthlyPlan[] }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
      {plans.map((p) => <TokenPackageCard key={p.code} plan={p} />)}
    </div>
  );
}

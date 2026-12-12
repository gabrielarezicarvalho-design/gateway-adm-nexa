import { useState } from "react";
import { TokenPackageCard } from "@/components/gateway/TokenPackageCard";
import { cn } from "@/lib/utils";
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS, PLAN_TABS, TOKEN_PLANS, type MonthlyPlan, type PlanTab, type TokenPlan } from "@/lib/plans";

/** Tabs + cards of the plan catalog, shared by /planos, /tokens-pro and the client panel. */
export function PlansCatalog({ onBuy, tokenPlans = TOKEN_PLANS }: { onBuy?: (code: string) => void; tokenPlans?: TokenPlan[] } = {}) {
  const [tab, setTab] = useState<PlanTab>("tokens");
  return (
    <>
      <div role="tablist" aria-label="Tipos de plano" className="mx-auto mt-8 flex w-fit flex-wrap justify-center gap-1 rounded-full border bg-card p-1">
        {PLAN_TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn("rounded-full px-5 py-2 font-mono text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {t.label}
          </button>
        ))}
      </div>
      <div key={tab} className="client-panel-enter mt-8">
        {tab === "tokens" && <TokenGrid plans={tokenPlans} unit="de tokens" onBuy={onBuy} />}
        {tab === "combo" && <TokenGrid plans={COMBO_PLANS} unit="de acesso" onBuy={onBuy} />}
        {tab === "mensal" && <MonthlyGrid plans={MONTHLY_PLANS} onBuy={onBuy} />}
        {tab === "gpt" && <MonthlyGrid plans={GPT_PLANS} onBuy={onBuy} />}
      </div>
    </>
  );
}

function TokenGrid({ plans, unit, onBuy }: { plans: TokenPlan[]; unit: string; onBuy?: ((code: string) => void) | undefined }) {
  return (
    <div className={cn("grid grid-cols-2 items-start gap-2.5 sm:grid-cols-2 sm:gap-4", plans.length > 2 ? "lg:grid-cols-3 lg:gap-6" : "mx-auto max-w-[584px] sm:gap-6", unit === "de tokens" && "mx-auto max-w-[820px]")}>
      {plans.map((p) => <TokenPackageCard key={p.code} plan={p} onBuy={onBuy} />)}
    </div>
  );
}

function MonthlyGrid({ plans, onBuy }: { plans: MonthlyPlan[]; onBuy?: ((code: string) => void) | undefined }) {
  return (
    <div className="grid grid-cols-2 items-start gap-2.5 sm:gap-4 xl:grid-cols-4 xl:gap-6">
      {plans.map((p) => <TokenPackageCard key={p.code} plan={p} onBuy={onBuy} />)}
    </div>
  );
}

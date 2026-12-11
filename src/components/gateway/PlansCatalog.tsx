import { useState } from "react";
import { TokenPackageCard } from "@/components/gateway/TokenPackageCard";
import { cn } from "@/lib/utils";
import { COMBO_PLANS, GPT_PLANS, MONTHLY_PLANS, PLAN_TABS, TOKEN_PLANS, type MonthlyPlan, type PlanTab, type TokenPlan } from "@/lib/plans";

/** Tabs + cards of the Tokens Pro plan catalog, shared by /planos and /nexa-cloud. */
export function PlansCatalog() {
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
        {tab === "tokens" && <TokenGrid plans={TOKEN_PLANS} unit="de tokens" />}
        {tab === "combo" && <TokenGrid plans={COMBO_PLANS} unit="de acesso" />}
        {tab === "mensal" && <MonthlyGrid plans={MONTHLY_PLANS} />}
        {tab === "gpt" && <MonthlyGrid plans={GPT_PLANS} />}
      </div>
    </>
  );
}

function TokenGrid({ plans, unit }: { plans: TokenPlan[]; unit: string }) {
  return (
    <div className={cn("grid grid-cols-1 items-start gap-4 sm:grid-cols-2", plans.length > 2 ? "lg:grid-cols-3 lg:gap-6" : "mx-auto max-w-[584px] sm:gap-6", unit === "de tokens" && "mx-auto max-w-[820px]")}>
      {plans.map((p) => <TokenPackageCard key={p.code} plan={p} />)}
    </div>
  );
}

function MonthlyGrid({ plans }: { plans: MonthlyPlan[] }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4 xl:gap-6">
      {plans.map((p) => <TokenPackageCard key={p.code} plan={p} />)}
    </div>
  );
}

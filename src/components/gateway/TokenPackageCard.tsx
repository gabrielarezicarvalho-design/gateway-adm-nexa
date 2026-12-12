import type { ComponentProps } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPlanPrice, planPurchaseUrl, type MonthlyPlan, type TokenPlan } from "@/lib/plans";

export interface TokenPackageCardProps extends ComponentProps<"article"> {
  plan: TokenPlan | MonthlyPlan;
  /** When set, the buy button opens the caller's checkout instead of WhatsApp. */
  onBuy?: ((code: string) => void) | undefined;
}

/** Shared reference presentation for token packages, monthly plans, GPT plans and combos. */
export function TokenPackageCard({ plan, onBuy, className, ...props }: TokenPackageCardProps) {
  const isSubscription = "name" in plan;
  const dailyLimit = plan.dailyTokenLimit;
  const unit = "unit" in plan ? plan.unit : undefined;
  const monthly = isSubscription || dailyLimit !== undefined;
  const category = isSubscription ? (plan.code.startsWith("cc_monthly_gpt_") ? "GPT" : "MENSAL") : plan.title;
  const title = isSubscription ? plan.name : plan.size;
  const subtitle = dailyLimit === undefined ? "de tokens" : `${dailyLimit / 1_000_000} milhões de tokens por ciclo de 24 horas`;
  const detail = monthly ? null : plan.detail;
  const action = isSubscription ? "Contratar plano" : plan.action;
  const actionLabel = `Contratar ${title}${unit ? ` ${unit}` : ""}`;
  const originalCents = isSubscription ? plan.originalCents : undefined;
  const badge = plan.badge;
  const items = plan.items;

  return (
    <article {...props} className={cn("token-package-card flex w-full min-w-0 max-w-[280px] flex-col justify-self-center rounded border border-border bg-card px-5 pb-8 pt-7 font-sans text-card-foreground", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-xs">
          <span className="text-primary">TOKENS PRO</span>
          <span className="text-foreground"> / {category}</span>
        </p>
        {badge && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] text-primary">{badge}</span>}
      </div>
      <h3 className="mt-6 text-3xl font-bold leading-none">{title}</h3>
      <p className="text-xs leading-5">{subtitle}</p>
      {originalCents && <p className="mt-7 text-xs text-muted-foreground line-through">R$ {formatPlanPrice(originalCents)}</p>}
      <p className={cn("flex items-baseline gap-1 text-3xl font-bold leading-none", originalCents ? "mt-2" : "mt-7")}>
        {plan.priceCents === null ? <span className="text-xl">Sob consulta</span> : <><span className="text-xs">R$</span>{formatPlanPrice(plan.priceCents)}</>}
        {monthly && <span className="text-xs font-normal text-muted-foreground">/mês</span>}
      </p>
      {detail && <p className="mt-2 text-xs text-muted-foreground">{detail}</p>}
      {items && items.length > 0 && (
        <section className="mt-8" aria-label="Modelos e benefícios incluídos">
          <h4 className="text-xs font-semibold">Modelos incluídos</h4>
          <ul className="mt-1 space-y-3 text-[13px] leading-[19px] text-muted-foreground">
            {items.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-3 shrink-0 text-primary" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {onBuy && plan.priceCents !== null ? (
        <Button type="button" variant="outline" onClick={() => onBuy(plan.code)} aria-label={actionLabel} className="mt-5 h-10 w-full rounded border-border font-sans text-xs font-normal shadow-sm">
          {action}<ArrowRight aria-hidden="true" className="size-4" />
        </Button>
      ) : <Button asChild variant="outline" className="mt-5 h-10 w-full rounded border-border font-sans text-xs font-normal shadow-sm">
        <a href={planPurchaseUrl(plan)} target="_blank" rel="noreferrer" aria-label={actionLabel}>
          {action}<ArrowRight aria-hidden="true" className="size-4" />
        </a>
      </Button>}
    </article>
  );
}

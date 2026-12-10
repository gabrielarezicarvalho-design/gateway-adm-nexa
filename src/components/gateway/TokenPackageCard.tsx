import type { ComponentProps } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatPlanPrice, PLANS_PURCHASE_URL, type TokenPlan } from "@/lib/plans";

export interface TokenPackageCardProps extends ComponentProps<"article"> {
  plan: TokenPlan;
}

/** Reference presentation only; package balances and key access are unchanged. */
export function TokenPackageCard({ plan, className, ...props }: TokenPackageCardProps) {
  return (
    <article {...props} className={cn("token-package-card flex w-full min-w-0 max-w-[280px] flex-col justify-self-center rounded border border-border bg-card px-5 pb-8 pt-7 font-sans text-card-foreground", className)}>
      <p className="text-xs">
        <span className="text-primary">TOKENS PRO</span>
        <span className="text-foreground"> / {plan.title}</span>
      </p>
      <h3 className="mt-6 text-3xl font-bold leading-none">{plan.size}</h3>
      <p className="text-xs leading-5">de tokens</p>
      <p className="mt-5 flex items-baseline gap-1 text-3xl font-bold leading-none">
        {plan.priceCents === null ? <span className="text-xl">Sob consulta</span> : <><span className="text-xs">R$</span>{formatPlanPrice(plan.priceCents)}</>}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">{plan.detail}</p>
      <section className="mt-10" aria-label="Modelos e benefícios incluídos">
        <h4 className="text-xs font-semibold">Modelos incluídos</h4>
        <ul className="mt-1 space-y-3 text-[13px] leading-[19px] text-muted-foreground">
          {plan.items?.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Check aria-hidden="true" className="size-3 shrink-0 text-primary" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>
      <Button asChild variant="outline" className="mt-5 h-10 w-full rounded border-border font-sans text-xs font-normal shadow-sm">
        <a href={PLANS_PURCHASE_URL} target="_blank" rel="noreferrer" aria-label={`Contratar plano de ${plan.size.toLowerCase()} de tokens`}>
          {plan.action}<ArrowRight aria-hidden="true" className="size-4" />
        </a>
      </Button>
    </article>
  );
}
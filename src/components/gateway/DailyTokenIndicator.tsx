import { useQuery } from "@tanstack/react-query";
import { Gauge } from "lucide-react";
import { DAILY_TOKEN_TARGET, dailyTokenProgress, loadDailyTokenUsage } from "@/lib/account-activity";

export interface DailyTokenIndicatorProps {
  userId: string;
}

export function DailyTokenIndicator({ userId }: DailyTokenIndicatorProps) {
  const daily = useQuery({
    queryKey: ["daily-token-usage", userId],
    queryFn: () => loadDailyTokenUsage(userId),
    refetchInterval: 15_000,
  });
  const tokens = daily.data ?? 0;
  const progress = dailyTokenProgress(tokens);
  const value = daily.isPending ? "…" : daily.isError ? "—" : tokens.toLocaleString("pt-BR");
  return (
    <div className="flex min-w-0 items-center gap-4 border-b p-6 md:border-b-0 md:border-r">
      <div className="relative grid size-14 shrink-0 place-items-center" role="progressbar" aria-label="Consumo diário: meta de 5 bilhões de tokens" aria-valuemin={0} aria-valuemax={DAILY_TOKEN_TARGET} aria-valuenow={Math.min(tokens, DAILY_TOKEN_TARGET)} aria-valuetext={daily.isError ? "Consumo indisponível" : `${value} tokens registrados hoje`}>
        <svg className="absolute inset-0 size-full" viewBox="0 0 56 56" aria-hidden="true">
          <circle cx="28" cy="28" r="24" fill="none" stroke="currentColor" strokeWidth="4" className="text-muted" />
          <circle cx="28" cy="28" r="24" fill="none" stroke="currentColor" strokeWidth="4" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress} transform="rotate(-90 28 28)" className="text-primary motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500" />
        </svg>
        <Gauge className="size-6 text-primary" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Hoje · Brasília</p>
        <p className="mt-2 break-words font-display text-2xl font-bold text-primary md:text-3xl" aria-live="polite">{value}</p>
        <p className="mt-2 font-mono text-[11px] text-foreground">Tokens utilizados na conta</p>
        <p className="mt-1 text-xs text-muted-foreground">{daily.isError ? "Não foi possível carregar o consumo diário" : "Novas chamadas registradas hoje"}</p>
      </div>
    </div>
  );
}
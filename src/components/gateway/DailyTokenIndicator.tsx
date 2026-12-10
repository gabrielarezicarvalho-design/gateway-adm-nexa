import { useQuery } from "@tanstack/react-query";
import { DAILY_TOKEN_TARGET, compactTokens, dailyTokenProgress, loadDailyTokenUsage } from "@/lib/account-activity";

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
  const exact = daily.isPending ? "…" : daily.isError ? "—" : tokens.toLocaleString("pt-BR");
  const inside = daily.isPending ? "…" : daily.isError ? "—" : compactTokens(tokens);
  return (
    <div className="flex min-w-0 items-center gap-5 border-b p-6 md:border-b-0 md:border-r">
      <div
        className="relative grid size-28 shrink-0 place-items-center md:size-32"
        role="progressbar"
        aria-label="Consumo diário: meta de 5 bilhões de tokens"
        aria-valuemin={0}
        aria-valuemax={DAILY_TOKEN_TARGET}
        aria-valuenow={Math.min(tokens, DAILY_TOKEN_TARGET)}
        aria-valuetext={daily.isError ? "Consumo indisponível" : `${exact} tokens registrados hoje`}
      >
        <svg className="absolute inset-0 size-full" viewBox="0 0 128 128" aria-hidden="true">
          <circle cx="64" cy="64" r="58" fill="none" stroke="currentColor" strokeWidth="7" className="text-muted" />
          <circle
            cx="64" cy="64" r="58" fill="none" stroke="currentColor" strokeWidth="7"
            pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress}
            transform="rotate(-90 64 64)"
            className="text-primary motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
          />
        </svg>
        <p className="w-3/4 break-words text-center font-display text-lg font-bold leading-tight text-primary md:text-xl" aria-hidden="true">
          {inside}
        </p>
      </div>
      <div className="min-w-0">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Hoje · Brasília</p>
        <p className="mt-2 font-mono text-[11px] text-foreground">Tokens utilizados na conta</p>
        <p className="mt-1 break-words font-mono text-xs text-muted-foreground" aria-live="polite">
          {daily.isError ? "Não foi possível carregar o consumo diário" : `${exact} tokens hoje`}
        </p>
      </div>
    </div>
  );
}

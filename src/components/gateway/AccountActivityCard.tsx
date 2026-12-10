import { Gauge } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { compactTokens, loadActiveKeyCount, recordedRequests } from "@/lib/account-activity";

export interface AccountActivityCardProps {
  userId: string;
  onManage: () => void;
}

export function AccountActivityCard({ userId, onManage }: AccountActivityCardProps) {
  const totals = useQuery({
    queryKey: ["token-usage", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("token_usage_totals")
        .select("input_tokens, output_tokens, total_tokens, started_at").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
  const activity = useQuery({
    queryKey: ["account-activity", userId],
    queryFn: async () => {
      // Paginate aggregates so accounts with more than 1,000 keys remain accurate.
      let requests = 0;
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await supabase.from("api_key_usage").select("messages_count")
          .eq("user_id", userId).order("api_key_id").range(offset, offset + 499);
        if (error) throw error;
        requests += recordedRequests(data ?? []);
        if (!data || data.length < 500) break;
      }
      return { requests, activeKeys: await loadActiveKeyCount(userId) };
    },
    refetchInterval: 30_000,
  });
  const tokens = totals.data?.total_tokens ?? 0;
  const tokenValue = totals.isPending ? "…" : totals.isError ? "—" : compactTokens(tokens);
  const requestValue = activity.isPending ? "…" : activity.isError ? "—" : activity.data.requests.toLocaleString("pt-BR");
  const activeKeys = activity.isPending ? "…" : activity.isError ? "—" : activity.data.activeKeys.toLocaleString("pt-BR");
  return (
    <section aria-label="Atividade da conta" className="grid overflow-hidden rounded-lg border bg-card md:grid-cols-[1.5fr_1fr_0.9fr_1fr]">
      <div className="flex min-w-0 items-center gap-4 border-b p-6 md:border-b-0 md:border-r">
        <div className="grid size-14 shrink-0 place-items-center rounded-full border-4 border-muted border-t-primary text-primary" aria-hidden="true">
          <Gauge className="size-6" />
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase text-muted-foreground">Hoje · Brasília</p>
          <p className="mt-2 font-display text-4xl font-bold text-primary">—</p>
          <p className="mt-2 font-mono text-[11px] text-foreground">Tokens utilizados na conta</p>
          <p className="mt-1 text-xs text-muted-foreground">Histórico diário não registrado</p>
        </div>
      </div>
      <div className="min-w-0 border-b p-6 md:border-b-0 md:border-r">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Semana</p>
        <p className="mt-2 font-display text-3xl font-bold" aria-live="polite">{tokenValue}</p>
        <div className="mt-3 h-1 rounded-full bg-muted" aria-hidden="true" />
        <p className="mt-3 break-words font-mono text-[11px] text-muted-foreground">
          {totals.isPending ? "Carregando consumo…" : totals.isError ? "Não foi possível carregar o consumo" : `${tokens.toLocaleString("pt-BR")} tokens acumulados até agora`}
        </p>
        <div className="mt-4 flex h-7 items-end border-b border-border">
          <p className="pb-2 text-xs text-muted-foreground">{totals.data ? `Desde ${new Date(totals.data.started_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : "Consumo registrado na conta"}</p>
        </div>
      </div>
      <div className="min-w-0 border-b p-6 md:border-b-0 md:border-r">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Requisições registradas</p>
        <p className="mt-2 font-display text-3xl font-bold" aria-live="polite">{requestValue}</p>
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">{activity.isError ? "Não foi possível carregar as chamadas" : "Chamadas acumuladas nas chaves"}</p>
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">Sem separação por dia</p>
      </div>
      <div className="min-w-0 p-6">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Chaves ativas</p>
        <p className="mt-2 font-display text-3xl font-bold" aria-live="polite">{activeKeys}</p>
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">{activity.isError ? "Não foi possível carregar as chaves" : "Chaves ativas e não vencidas"}</p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
          <p className="font-mono text-[11px] text-muted-foreground">Chaves de clientes</p>
          <Button variant="link" size="sm" className="h-auto shrink-0 px-0 py-0 font-mono text-[11px]" onClick={onManage}>Gerenciar</Button>
        </div>
      </div>
    </section>
  );
}
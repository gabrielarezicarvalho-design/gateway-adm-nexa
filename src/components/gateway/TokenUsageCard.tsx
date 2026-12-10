import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loadActiveKeyCount } from "@/lib/account-activity";

export function TokenUsageCard({ userId }: { userId: string }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["token-usage", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("token_usage_totals")
        .select("input_tokens, output_tokens, total_tokens, started_at")
        .eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
    refetchInterval: 30_000,
  });
  const activeKeys = useQuery({
    queryKey: ["active-key-count", userId],
    queryFn: () => loadActiveKeyCount(userId),
    refetchInterval: 30_000,
  });
  const format = (value: number) => value.toLocaleString("pt-BR");
  const keyLabel = activeKeys.isPending
    ? "… chaves ativas"
    : activeKeys.isError
      ? "— chaves ativas"
      : `${activeKeys.data} ${activeKeys.data === 1 ? "chave ativa" : "chaves ativas"}`;
  return (
    <div className="terminal-card min-w-0 p-4" aria-label="Consumo de tokens">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Tokens consumidos</p>
        <Coins className="size-4 shrink-0 text-primary" />
      </div>
      <p className="break-words font-mono text-2xl font-bold text-primary" aria-live="polite">
        {isPending ? "…" : isError ? "—" : format(data?.total_tokens ?? 0)}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {isError ? "Não foi possível carregar o consumo." : `${format(data?.input_tokens ?? 0)} entrada · ${format(data?.output_tokens ?? 0)} saída`}
      </p>
      <p className="mt-1 break-words text-center font-mono text-[11px] text-muted-foreground">
        {keyLabel} · {data ? `Acumulado desde ${new Date(data.started_at).toLocaleDateString("pt-BR")}` : "Novas chamadas · consumo informado pelo provedor"}
      </p>
    </div>
  );
}

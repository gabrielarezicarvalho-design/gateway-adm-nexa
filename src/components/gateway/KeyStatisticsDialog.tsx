import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { rankKeyModels } from "@/lib/key-statistics";
import { keyPlanBalance, keyPlanDailyLimit } from "@/lib/key-plans";
import { allowanceCycleState } from "@/lib/allowance-cycle";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface KeyStatisticsDialogProps {
  apiKey: Database["public"]["Tables"]["api_keys"]["Row"];
  onClose: () => void;
}

const format = (value: number) => value.toLocaleString("pt-BR");
const date = (value: string | null) => value ? new Date(value).toLocaleString("pt-BR") : "Sem registro";

export function KeyStatisticsDialog({ apiKey, onClose }: KeyStatisticsDialogProps) {
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["key-statistics", apiKey.user_id, apiKey.id],
    queryFn: async () => {
      const [usage, models] = await Promise.all([
        supabase.from("api_key_usage").select("total_tokens,input_tokens,output_tokens,messages_count,started_at,updated_at").eq("api_key_id", apiKey.id).eq("user_id", apiKey.user_id).maybeSingle(),
        supabase.from("api_key_model_usage").select("model,total_tokens,messages_count").eq("api_key_id", apiKey.id).eq("user_id", apiKey.user_id).order("messages_count", { ascending: false }).order("total_tokens", { ascending: false }).order("model").limit(20),
      ]);
      if (usage.error || models.error) throw new Error("Não foi possível consultar as estatísticas.");
      return { usage: usage.data, models: rankKeyModels(models.data ?? []) };
    },
    staleTime: 0,
  });
  const usage = data?.usage;
  const cycleLimit = keyPlanDailyLimit(apiKey.plan_code);
  const cycle = cycleLimit === null ? null : allowanceCycleState(apiKey.allowance_cycle_started_at, apiKey.allowance_cycle_tokens, cycleLimit);
  const balance = keyPlanBalance(apiKey.plan_code, apiKey.token_limit, usage?.total_tokens ?? 0, cycle?.used ?? 0);
  const remaining = balance.remaining;
  const top = data?.models[0];
  const stats = [
    { label: balance.daily ? "Franquia por ciclo de 24 horas" : "Pacote de tokens", value: balance.limit === null ? "Sem limite" : format(balance.limit) },
    { label: balance.daily ? "Consumidos no ciclo" : "Tokens utilizados", value: format(balance.used) },
    { label: balance.daily ? "Restantes no ciclo" : "Tokens restantes", value: remaining === null ? "Sem limite" : format(remaining) },
    ...(balance.daily ? [{ label: "Total acumulado", value: format(usage?.total_tokens ?? 0) }, { label: "Renovação", value: cycle?.carryover ? "Assim que o saldo acabar" : date(cycle?.resetsAt ?? null) }] : []),
    { label: "Respostas registradas", value: format(usage?.messages_count ?? 0) },
    { label: "Tokens de entrada", value: format(usage?.input_tokens ?? 0) },
    { label: "Tokens de saída", value: format(usage?.output_tokens ?? 0) },
  ];

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BarChart3 className="size-5 text-primary" /> Estatísticas da chave</DialogTitle>
          <DialogDescription className="break-all">{apiKey.name} · {apiKey.key_prefix}…</DialogDescription>
        </DialogHeader>
        {isPending ? <p role="status" className="py-8 text-center text-muted-foreground">Carregando estatísticas…</p> : isError ? (
          <div role="alert" className="space-y-3"><p>Não foi possível carregar as estatísticas.</p><Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button></div>
        ) : (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3">
              {stats.map(({ label, value }) => <div key={label} className="min-w-0 rounded-lg border bg-muted/30 p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-mono text-lg font-semibold text-primary">{value}</dd></div>)}
            </dl>
            <div className="rounded-lg border p-4">
              <p className="text-sm text-muted-foreground">Modelo mais utilizado</p>
              <p className="mt-1 break-all font-mono font-semibold">{top?.model ?? "Ainda sem histórico por modelo"}</p>
              {top && <p className="mt-1 text-xs text-muted-foreground">{format(top.messages_count)} respostas · {format(top.total_tokens)} tokens</p>}
              <p className="mt-2 text-xs text-muted-foreground">Por quantidade de respostas, com tokens como desempate. O histórico por modelo começa nas novas chamadas; consumo anterior continua no total.</p>
            </div>
            {!!data?.models.length && <div className="space-y-2"><h3 className="text-sm font-medium">Uso por modelo / combo (até 20 mais utilizados)</h3>{data.models.map((model) => <div key={model.model} className="flex flex-col gap-1 rounded-md bg-muted/30 p-3 text-sm sm:flex-row sm:justify-between"><span className="break-all font-mono">{model.model}</span><span className="shrink-0 text-xs text-muted-foreground">{format(model.messages_count)} respostas · {format(model.total_tokens)} tokens</span></div>)}</div>}
            <div className="space-y-1 text-xs text-muted-foreground">
              <p>Status: {apiKey.status === "revoked" ? "Revogada" : apiKey.expires_at && new Date(apiKey.expires_at) <= new Date() ? "Expirada" : remaining === 0 ? "Saldo esgotado" : "Ativa"}</p>
              <p>Validade: {apiKey.expires_at ? date(apiKey.expires_at) : "Sem expiração"}</p>
              {balance.daily && <p>Ciclo de 24 horas. Se acabar antes, aguarde a renovação; se sobrar saldo, ele continua sem acúmulo e renova assim que acabar.</p>}
              <p>Último uso: {date(apiKey.last_used_at)}</p>
              <p>Último consumo registrado: {date(usage?.updated_at ?? null)}</p>
            </div>
            <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>{isFetching ? "Atualizando…" : "Atualizar estatísticas"}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
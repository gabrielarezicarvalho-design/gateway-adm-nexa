import type { ComponentProps } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ScrollText } from "lucide-react";
import { gatewayLogsQuery } from "@/lib/gateway-logs";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LogsConnectionMap } from "./LogsConnectionMap";
import { LogsActivityTable } from "./LogsActivityTable";
import { GatewayErrorDiagnostic } from "./GatewayErrorDiagnostic";

export interface LogsSectionProps extends ComponentProps<"section"> {}

export function LogsSection({ className, ...props }: LogsSectionProps) {
  const { data, isPending, isError, isFetching, refetch } = useQuery(gatewayLogsQuery);
  return <section className={cn("min-w-0 space-y-6", className)} {...props}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><ScrollText className="size-5 text-primary" /> Logs</h2>
      <div className="flex flex-wrap items-center gap-2"><GatewayErrorDiagnostic /><Button variant="outline" size="icon" aria-label="Atualizar logs" title="Atualizar logs" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={cn(isFetching && "animate-spin motion-reduce:animate-none")} /></Button></div>
    </div>
    {isPending ? <div role="status" className="flex min-h-80 animate-pulse items-center justify-center rounded-md border bg-card text-sm text-muted-foreground">Carregando logs…</div> : isError ? <div role="alert" className="flex flex-wrap items-center gap-3 border-y py-6"><p className="text-sm text-destructive">Não foi possível carregar os logs.</p><Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button></div> : data && <>
      <LogsConnectionMap connections={data.connections} activity={data.activity} />
      <section className="min-w-0 rounded-lg border border-border/70 bg-card/50 p-4 backdrop-blur-sm sm:p-6">
        <h3 className="mb-3 text-sm font-semibold">Por fornecedor</h3>
        {data.connections.length === 0 ? <p className="text-xs text-muted-foreground">Nenhum fornecedor cadastrado.</p> : <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">{data.connections.map((connection) => <div key={connection.id} className="flex min-w-0 items-center justify-between gap-3 border-y border-border/60 py-3 text-xs"><span className="truncate" title={connection.name}>{connection.name}</span><span className={cn("shrink-0 font-mono text-muted-foreground", connection.enabled && connection.status === "online" && "text-primary", connection.enabled && connection.status === "offline" && "text-destructive")}>{!connection.enabled ? "Inativo" : connection.status === "online" ? "Online" : connection.status === "offline" ? "Offline" : "Não verificado"} · {connection.models.length} modelos</span></div>)}</div>}
      </section>
      <LogsActivityTable activity={data.activity} />
    </>}
  </section>;
}
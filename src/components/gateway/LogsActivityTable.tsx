import type { ComponentProps } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { RequestLog } from "@/lib/gateway-logs";
import { cn } from "@/lib/utils";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";

export interface LogsActivityTableProps extends ComponentProps<"section"> {
  activity: RequestLog[];
}

const number = (value: number | null) => value === null ? "—" : value.toLocaleString("pt-BR");
export function LogsActivityTable({ activity, className, ...props }: LogsActivityTableProps) {
  return <section className={cn("terminal-card min-w-0 p-4 sm:p-6", className)} {...props}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Chamadas recentes</h3>
      <span className="font-mono text-[11px] text-muted-foreground">atualiza a cada 5 s</span>
    </div>
    <p className="mb-4 text-xs text-muted-foreground">Últimas 100 tentativas · horário de Brasília · cache não informado aparece como —</p>
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead className="border-b text-muted-foreground"><tr>{["Quando", "Cliente", "Modelo pedido", "Fornecedor", "Entrada / Saída", "Cache lido / criado", "Tempo", "Status", "Detalhes"].map((label) => <th key={label} className="px-3 py-3 font-medium first:pl-0">{label}</th>)}</tr></thead>
        <tbody>
          {activity.map((row) => <tr key={row.id} className="border-b border-border/60 transition-colors hover:bg-muted/30">
            <td className="py-3 pr-3 text-muted-foreground" title={new Date(row.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}>{formatDistanceToNowStrict(new Date(row.created_at), { addSuffix: true, locale: ptBR })}</td>
            <td className="max-w-48 truncate px-3 py-3" title={row.client_name}>{row.client_name}</td>
            <td className="px-3 py-3 font-mono" title={row.provider_model}>{row.model}</td>
            <td className="px-3 py-3">{row.provider_name}</td>
            <td className="px-3 py-3 font-mono"><span className="text-chart-3">{number(row.input_tokens)} ↑</span><span className="ml-2 text-primary">{number(row.output_tokens)} ↓</span></td>
            <td className="px-3 py-3 font-mono text-chart-2">{number(row.cache_read_tokens)} / {number(row.cache_creation_tokens)}</td>
            <td className="px-3 py-3 font-mono text-muted-foreground">{row.duration_ms === null ? "—" : `${(row.duration_ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} s`}</td>
            <td className={cn("px-3 py-3 font-mono", row.state === "completed" ? "text-primary" : row.state === "failed" ? "text-destructive" : "text-chart-3")} title={`HTTP fornecedor: ${row.upstream_status ?? "não recebido"} · resultado: ${row.http_status ?? "pendente"}`}>{row.state === "pending" ? "Em andamento" : row.state === "cancelled" ? "499 · Cancelado" : `${row.upstream_status ?? row.http_status}${row.state === "failed" && row.upstream_status !== null && row.upstream_status < 400 ? " · Falha" : ""}`}</td>
            <td className="px-3 py-3">{row.state === "failed" || row.state === "cancelled" ? <Button variant="ghost" size="sm" asChild><Link to="/painel/chamadas/$requestId" params={{ requestId: row.id }} aria-label={`Ver detalhes da falha de ${row.client_name}`}><ArrowUpRight className="size-4" /> Ver detalhes</Link></Button> : "—"}</td>
          </tr>)}
          {activity.length === 0 && <tr><td colSpan={9} className="py-12 text-center text-muted-foreground">Nenhuma chamada registrada ainda. O histórico começa nas novas chamadas.</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}
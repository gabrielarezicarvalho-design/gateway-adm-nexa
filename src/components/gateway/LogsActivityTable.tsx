import type { ComponentProps } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { LogActivity } from "@/lib/gateway-logs";
import { cn } from "@/lib/utils";

export interface LogsActivityTableProps extends ComponentProps<"section"> {
  activity: LogActivity[];
  clients: { id: string; name: string }[];
}

const number = (value: number) => value.toLocaleString("pt-BR");
export function LogsActivityTable({ activity, clients, className, ...props }: LogsActivityTableProps) {
  return <section className={cn("min-w-0 border-t pt-5", className)} {...props}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">Atividade recente</h3>
      <span className="font-mono text-[11px] text-muted-foreground">atualiza a cada 5 s</span>
    </div>
    <p className="mb-4 text-xs text-muted-foreground">Consumo acumulado por cliente e modelo. Chamadas individuais, fornecedor utilizado, cache, tempo e status HTTP não são registrados.</p>
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead className="border-b text-muted-foreground"><tr>{["Último registro", "Cliente", "Modelo pedido", "Fornecedor", "Entrada / Saída", "Respostas", "Cache", "Tempo", "Status"].map((label) => <th key={label} className="px-3 py-3 font-medium first:pl-0">{label}</th>)}</tr></thead>
        <tbody>
          {activity.map((row) => <tr key={row.id} className="border-b border-border/60 transition-colors hover:bg-muted/30">
            <td className="py-3 pr-3 text-muted-foreground" title={new Date(row.updated_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}>{formatDistanceToNowStrict(new Date(row.updated_at), { addSuffix: true, locale: ptBR })}</td>
            <td className="max-w-48 truncate px-3 py-3" title={clients.find((client) => client.id === row.api_key_id)?.name}>{clients.find((client) => client.id === row.api_key_id)?.name ?? "Chave removida"}</td>
            <td className="px-3 py-3 font-mono">{row.model}</td>
            <td className="px-3 py-3 text-muted-foreground">—</td>
            <td className="px-3 py-3 font-mono"><span className="text-chart-3">{number(row.input_tokens)} ↑</span><span className="ml-2 text-primary">{number(row.output_tokens)} ↓</span></td>
            <td className="px-3 py-3 font-mono">{number(row.messages_count)}</td>
            <td className="px-3 py-3 text-chart-2">—</td><td className="px-3 py-3 text-muted-foreground">—</td><td className="px-3 py-3 text-muted-foreground">—</td>
          </tr>)}
          {activity.length === 0 && <tr><td colSpan={9} className="py-12 text-center text-muted-foreground">Nenhum consumo registrado ainda.</td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export interface LogsConnection {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
  models: string[];
}
export interface LogsConnectionMapProps extends ComponentProps<"section"> {
  connections: LogsConnection[];
}

export function LogsConnectionMap({ connections, className, ...props }: LogsConnectionMapProps) {
  const height = Math.max(370, Math.ceil(connections.length / 2) * 70 + 100);
  const center = height / 2;
  return (
    <section className={cn("min-w-0 space-y-3", className)} {...props}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="size-2 rounded-full bg-primary" /> Ao vivo</h3>
        <p className="text-xs text-muted-foreground">Estado das conexões · verde: online · vermelho: offline</p>
      </div>
      <div className="logs-map overflow-x-auto rounded-md border bg-card">
        {connections.length === 0 ? <p className="flex min-h-72 items-center justify-center text-sm text-muted-foreground">Nenhuma conexão cadastrada.</p> : (
          <svg viewBox={`0 0 1000 ${height}`} className="min-w-[640px] w-full" role="img" aria-label="Mapa das conexões do Tokens Pro">
            {connections.map((connection, i) => {
              const side = i % 2 === 0 ? -1 : 1;
              const count = Math.ceil((connections.length - (side === 1 ? 1 : 0)) / 2);
              const row = Math.floor(i / 2);
              const x = 500 + side * (row % 2 === 0 ? 310 : 245);
              const y = ((row + 1) * height) / (count + 1);
              const online = connection.enabled && connection.status === "online";
              const offline = connection.enabled && connection.status === "offline";
              const state = !connection.enabled ? "Inativo" : online ? "Online" : offline ? "Offline" : "Não verificado";
              return <g key={connection.id}>
                <path d={`M 500 ${center} Q ${500 + side * 100} ${y} ${x} ${y}`} className={cn("fill-none stroke-border", online && "stroke-primary/35", offline && "stroke-destructive/40")} strokeWidth="1.5" />
                <rect x={x - 100} y={y - 22} width="200" height="44" rx="5" className={cn("fill-card stroke-border", online && "stroke-primary/50")} />
                <circle cx={x - 83} cy={y} r="3" className={cn("fill-muted-foreground", online && "fill-primary", offline && "fill-destructive")} />
                <text x={x - 72} y={y - 2} className="fill-foreground font-sans text-[12px] font-medium">{connection.name.length > 24 ? `${connection.name.slice(0, 23)}…` : connection.name}</text>
                <text x={x - 72} y={y + 13} className="fill-muted-foreground font-sans text-[10px]">{state}</text>
                <title>{connection.name} · {state}</title>
              </g>;
            })}
            <rect x="425" y={center - 22} width="150" height="44" rx="6" className="fill-card stroke-primary" />
            <rect x="437" y={center - 10} width="20" height="20" rx="4" className="fill-primary" />
            <text x="447" y={center + 4} textAnchor="middle" className="fill-primary-foreground font-sans text-[12px] font-bold">T</text>
            <text x="468" y={center + 4} className="fill-foreground font-sans text-[13px] font-semibold">Tokens Pro</text>
          </svg>
        )}
      </div>
    </section>
  );
}
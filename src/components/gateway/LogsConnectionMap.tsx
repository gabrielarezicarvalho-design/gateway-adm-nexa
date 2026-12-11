import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import type { RequestLog } from "@/lib/gateway-logs";

export interface LogsConnection {
  id: string;
  name: string;
  enabled: boolean;
  status: string;
  models: string[];
}
export interface LogsConnectionMapProps extends ComponentProps<"section"> {
  connections: LogsConnection[];
  activity: RequestLog[];
}

const WIDE_WIDTH = 1000;
const NARROW_WIDTH = 340;
const NARROW_TOP = 150;
const NARROW_ROW = 58;

/** Shared state of one connection node, used by both the wide and the narrow drawing. */
function nodeState(connection: LogsConnection, activity: RequestLog[]) {
  const recent = activity.find((log) => log.connection_id === connection.id);
  const active =
    recent?.state === "pending" ||
    Boolean(recent && Date.now() - Date.parse(recent.updated_at) < 60_000);
  const failed = active && recent?.state === "failed";
  const online = connection.enabled && connection.status === "online";
  const offline = connection.enabled && connection.status === "offline";
  const state = !connection.enabled
    ? "Inativo"
    : online
      ? "Online"
      : offline
        ? "Offline"
        : "Não verificado";
  const status = active
    ? recent?.state === "pending"
      ? "Recebendo pedido…"
      : failed
        ? `Falha · ${recent?.http_status}`
        : "Resposta recebida"
    : state;
  return { online, offline, active, failed, state, status };
}

const lineClass = (online: boolean, offline: boolean, active: boolean, failed: boolean) =>
  cn(
    "fill-none stroke-border",
    online && "stroke-primary/35",
    offline && "stroke-destructive/40",
    active && "logs-flow stroke-primary",
    failed && "stroke-destructive",
  );

const boxClass = (online: boolean) => cn("fill-card stroke-border", online && "stroke-primary/50");
const dotClass = (online: boolean, offline: boolean) =>
  cn("fill-muted-foreground", online && "fill-primary", offline && "fill-destructive");
const statusClass = (active: boolean, failed: boolean) =>
  cn("fill-muted-foreground font-sans text-[10px]", active && "fill-primary", failed && "fill-destructive");

const truncate = (name: string) => (name.length > 24 ? `${name.slice(0, 23)}…` : name);

export function LogsConnectionMap({ connections, activity, className, ...props }: LogsConnectionMapProps) {
  const wideHeight = Math.max(370, Math.ceil(connections.length / 2) * 70 + 100);
  const wideCenter = wideHeight / 2;
  const narrowHeight = NARROW_TOP + Math.max(0, connections.length - 1) * NARROW_ROW + 42;

  return (
    <section className={cn("min-w-0 space-y-3", className)} {...props}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span className="logs-live-dot size-2 rounded-full bg-primary" /> Ao vivo
        </h3>
        <p className="text-xs text-muted-foreground">
          Fluxo das últimas chamadas · vermelho: falha · verde: resposta
        </p>
      </div>
      <div className="logs-map overflow-x-auto rounded-md border bg-card">
        {connections.length === 0 ? (
          <p className="flex min-h-72 items-center justify-center text-sm text-muted-foreground">
            Nenhuma conexão cadastrada.
          </p>
        ) : (
          <>
            {/* Narrow: one column that always fits the card, so the mobile view never scrolls sideways. */}
            <svg
              viewBox={`0 0 ${NARROW_WIDTH} ${narrowHeight}`}
              className="mx-auto block w-full max-w-[420px] md:hidden"
              role="img"
              aria-label="Mapa das conexões do Tokens Pro"
            >
              <circle cx="170" cy="78" r="53" className="logs-hub-ring fill-none stroke-primary/15" />
              <circle cx="170" cy="78" r="76" className="fill-none stroke-border/40" strokeDasharray="2 8" />
              {connections.map((connection, i) => {
                const s = nodeState(connection, activity);
                const y = NARROW_TOP + i * NARROW_ROW;
                return (
                  <g key={connection.id}>
                    <path
                      d={`M 170 100 C 60 100 58 ${y - 26} 58 ${y}`}
                      className={lineClass(s.online, s.offline, s.active, s.failed)}
                      strokeWidth={s.active ? "2.5" : "1.5"}
                    />
                    <rect x="58" y={y - 22} width="270" height="44" rx="5" className={boxClass(s.online)} />
                    <circle cx="74" cy={y} r="3" className={dotClass(s.online, s.offline)} />
                    <text x="86" y={y - 2} className="fill-foreground font-sans text-[12px] font-medium">
                      {truncate(connection.name)}
                    </text>
                    <text x="86" y={y + 13} className={statusClass(s.active, s.failed)}>
                      {s.status}
                    </text>
                    <title>
                      {connection.name} · {s.state}
                    </title>
                  </g>
                );
              })}
              <rect x="95" y="56" width="150" height="44" rx="6" className="fill-card stroke-primary" />
              <rect x="107" y="68" width="20" height="20" rx="4" className="fill-primary" />
              <text x="117" y="82" textAnchor="middle" className="fill-primary-foreground font-sans text-[12px] font-bold">
                T
              </text>
              <text x="138" y="82" className="fill-foreground font-sans text-[13px] font-semibold">
                Tokens Pro
              </text>
            </svg>
            {/* Wide: the original hub with connections on both sides. */}
            <svg
              viewBox={`0 0 ${WIDE_WIDTH} ${wideHeight}`}
              className="hidden w-full min-w-[560px] md:block"
              role="img"
              aria-label="Mapa das conexões do Tokens Pro"
            >
              <circle cx="500" cy={wideCenter} r="53" className="logs-hub-ring fill-none stroke-primary/15" />
              <circle cx="500" cy={wideCenter} r="80" className="fill-none stroke-border/40" strokeDasharray="2 8" />
              {connections.map((connection, i) => {
                const s = nodeState(connection, activity);
                const side = i % 2 === 0 ? -1 : 1;
                const count = Math.ceil((connections.length - (side === 1 ? 1 : 0)) / 2);
                const row = Math.floor(i / 2);
                const x = 500 + side * (row % 2 === 0 ? 310 : 245);
                const y = ((row + 1) * wideHeight) / (count + 1);
                return (
                  <g key={connection.id}>
                    <path
                      d={`M 500 ${wideCenter} Q ${500 + side * 100} ${y} ${x} ${y}`}
                      className={lineClass(s.online, s.offline, s.active, s.failed)}
                      strokeWidth={s.active ? "2.5" : "1.5"}
                    />
                    <rect x={x - 100} y={y - 22} width="200" height="44" rx="5" className={boxClass(s.online)} />
                    <circle cx={x - 83} cy={y} r="3" className={dotClass(s.online, s.offline)} />
                    <text x={x - 72} y={y - 2} className="fill-foreground font-sans text-[12px] font-medium">
                      {truncate(connection.name)}
                    </text>
                    <text x={x - 72} y={y + 13} className={statusClass(s.active, s.failed)}>
                      {s.status}
                    </text>
                    <title>
                      {connection.name} · {s.state}
                    </title>
                  </g>
                );
              })}
              <rect x="425" y={wideCenter - 22} width="150" height="44" rx="6" className="fill-card stroke-primary" />
              <rect x="437" y={wideCenter - 10} width="20" height="20" rx="4" className="fill-primary" />
              <text
                x="447"
                y={wideCenter + 4}
                textAnchor="middle"
                className="fill-primary-foreground font-sans text-[12px] font-bold"
              >
                T
              </text>
              <text x="468" y={wideCenter + 4} className="fill-foreground font-sans text-[13px] font-semibold">
                Tokens Pro
              </text>
            </svg>
          </>
        )}
      </div>
    </section>
  );
}

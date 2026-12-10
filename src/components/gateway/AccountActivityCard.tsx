import { Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface AccountActivityCardProps {
  onManage: () => void;
}

export function AccountActivityCard({ onManage }: AccountActivityCardProps) {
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
        <p className="mt-2 font-display text-3xl font-bold">—</p>
        <div className="mt-3 h-1 rounded-full bg-muted" aria-hidden="true" />
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">Tokens nos últimos 7 dias</p>
        <div className="mt-4 flex h-7 items-end border-b border-border">
          <p className="pb-2 text-xs text-muted-foreground">Sem histórico por período</p>
        </div>
      </div>
      <div className="min-w-0 border-b p-6 md:border-b-0 md:border-r">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Requisições hoje</p>
        <p className="mt-2 font-display text-3xl font-bold">—</p>
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">Contagem diária não registrada</p>
        <p className="mt-2 font-mono text-[11px] text-muted-foreground">Semana: sem histórico</p>
      </div>
      <div className="min-w-0 p-6">
        <p className="font-mono text-[11px] uppercase text-muted-foreground">Validade</p>
        <p className="mt-2 font-display text-2xl font-bold">Não se aplica</p>
        <p className="mt-3 font-mono text-[11px] text-muted-foreground">Conta administrativa</p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3">
          <p className="font-mono text-[11px] text-muted-foreground">Chaves de clientes</p>
          <Button variant="link" size="sm" className="h-auto shrink-0 px-0 py-0 font-mono text-[11px]" onClick={onManage}>Gerenciar</Button>
        </div>
      </div>
    </section>
  );
}
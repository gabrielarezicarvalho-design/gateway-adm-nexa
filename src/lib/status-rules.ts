// Regras da página pública de status, calculadas sobre pedidos reais dos clientes.
export type BarState = "none" | "ok" | "partial" | "fail";
export type LiveState = "up" | "down" | "wait";

/** Disponibilidade = pedidos sem erro do servidor ÷ pedidos concluídos; sem pedidos, desconhecida. */
export function availability(requests: number, failures: number): number | null {
  if (requests <= 0) return null;
  return ((requests - failures) / requests) * 100;
}

/** Dia sem pedidos não tem dados; acima de 50% de falhas é queda, acima de 10% é parcial. */
export function barState(requests: number, failures: number): BarState {
  if (requests <= 0) return "none";
  const rate = failures / requests;
  if (rate > 0.5) return "fail";
  if (rate > 0.1) return "partial";
  return "ok";
}

/** Últimos 15 minutos: todos falhando = indisponível; sem pedidos = aguardando. */
export function liveState(requests: number, failures: number): LiveState {
  if (requests <= 0) return "wait";
  return failures >= requests ? "down" : "up";
}

export function formatPercent(v: number | null): string {
  return v == null ? "—" : `${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
}

// Dynamic display labels only: never change credentials, model IDs or API payloads.
export function translateDynamic(pt: string): string | undefined {
  const months: Record<string, string> = { jan: "Jan", fev: "Feb", mar: "Mar", abr: "Apr", mai: "May", jun: "Jun", jul: "Jul", ago: "Aug", set: "Sep", out: "Oct", nov: "Nov", dez: "Dec" };
  const compact = (value: string) => value.replace(/\s*mi$/, "M").replace(/\s*mil$/, "K");
  const rules: [RegExp, (...parts: string[]) => string][] = [
    [/^nos últimos (\d+) dias$/, (_, n) => `in the last ${n} days`],
    [/^de (\d+) dias$/, (_, n) => `of ${n} days`],
    [/^(\d+) modelos( autorizados)?$/, (_, n, suffix) => `${n} ${suffix ? "authorized " : ""}models`],
    [/^(\d+) chaves disponíveis nos seus planos\.$/, (_, n) => `${n} keys available on your plans.`],
    [/^([\d.,]+) tokens restantes (hoje|no pacote|no ciclo)$/, (_, n, period) => `${n} tokens remaining ${{ hoje: "today", "no pacote": "in the package", "no ciclo": "in this cycle" }[period]}`],
    [/^([\d.,]+) utilizados( hoje| no ciclo)?$/, (_, n, period) => `${n} used${period === " hoje" ? " today" : period === " no ciclo" ? " in this cycle" : ""}`],
    [/^([\d.,]+(?:\s*(?:mi|mil|M|B))?) tokens(\/dia|\/ciclo)?$/, (_, n, period) => `${compact(n)} tokens${period === "/dia" ? "/day" : period === "/ciclo" ? "/cycle" : ""}`],
    [/^([\d.,]+(?:\s*(?:mi|mil|M|B))?) (por dia|por ciclo|de tokens)$/, (_, n, unit) => `${compact(n)} ${unit === "por dia" ? "per day" : unit === "por ciclo" ? "per cycle" : "tokens"}`],
    [/^([\d.,]+) milhões de tokens por dia$/, (_, n) => `${n} million tokens per day`],
    [/^([\d.,]+) milhões de tokens por ciclo de 24 horas$/, (_, n) => `${n} million tokens per 24-hour cycle`],
    [/^([\d.,]+) MILHÕES$/, (_, n) => `${n} MILLION`],
    [/^([\d.,]+) mi$/, (_, n) => `${n}M`],
    [/^([\d.,]+) mil$/, (_, n) => `${n}K`],
    [/^Erro (\d+)$/, (_, code) => `Error ${code}`],
    [/^Copiar comando (\d+)$/, (_, n) => `Copy command ${n}`],
    [/^Copiar URL (.+)$/, (_, label) => `Copy URL ${label}`],
    [/^Contratar (.+)$/, (_, plan) => `Get ${plan.replace("MILHÕES", "MILLION").replace("de tokens", "tokens").replace("de acesso", "access")}`],
    [/^(\d{1,2}) de (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\.? · (.+)$/, (_, day, month, rest) => `${months[month]} ${day} · ${rest}`],
    [/^Até (.+)$/, (_, date) => `Until ${date}`],
    [/^Plano: (.+)\. O saldo só zera quando os tokens acabam; a validade da chave continua igual\.$/, (_, plan) => `Plan: ${plan}. The balance only reaches zero when your tokens run out; the key expiration remains unchanged.`],
    [/^(.+ UTC) · (Sem pedidos|Normal|Instabilidade parcial|Maioria dos pedidos com erro) · (\d+) pedidos, (\d+) falhas$/, (_, day, state, requests, failures) => `${day} · ${{ "Sem pedidos": "No requests", "Normal": "Normal", "Instabilidade parcial": "Partial instability", "Maioria dos pedidos com erro": "Most requests failed" }[state]} · ${requests} requests, ${failures} failures`],
    [/^(\d+) RPM, com controle de spam$/, (_, n) => `${n} RPM, with spam control`],
    [/^(\d+) RPM — demanda altíssima$/, (_, n) => `${n} RPM — very high demand`],
    [/^≈ R\$ ([\d.,]+) por milhão$/, (_, n) => `≈ R$ ${n} per million`],
  ];
  for (const [pattern, replacement] of rules) {
    const match = pt.match(pattern);
    if (match) return replacement(...match);
  }
  return undefined;
}
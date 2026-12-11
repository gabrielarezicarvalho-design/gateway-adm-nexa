import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BookOpen, LifeBuoy, MessageSquare } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { plansSupportUrl } from "@/lib/plans";
import { SUPPORT_WHATSAPP } from "@/nexa-cloud/components/PageShell";
import type { ClientKey, ClientModelUsage, ClientUsageDay } from "@/lib/client-dashboard";

export const format = (n: number) => new Intl.NumberFormat("pt-BR").format(n);
export const compact = (n: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n);
export const brDate = (iso: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";
export const STATUS_LABEL: Record<ClientKey["status"], string> = { active: "Ativa", revoked: "Revogada", expired: "Vencida", exhausted: "Sem saldo" };

export function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = async (value: string, id: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(id); setTimeout(() => setCopied(""), 2000); } catch { /* seleção manual */ }
  };
  return { copied, copy };
}

export function UsageChart({ days, height = 240 }: { days: ClientUsageDay[]; height?: number }) {
  return <div className="client-chart" style={{ height }}><ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{ top: 18, right: 8, left: 0, bottom: 0 }}>
    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
    <XAxis dataKey="day" interval="preserveStartEnd" tickFormatter={(v: string) => v === days.at(-1)?.day ? "Hoje" : v.slice(8, 10) + "/" + v.slice(5, 7)} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} axisLine={{ stroke: "var(--line)" }} tickLine={false} />
    <YAxis width={58} allowDecimals={false} tickFormatter={(v) => compact(Number(v))} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
    <Tooltip contentStyle={{ background: "var(--paper)", borderColor: "var(--line)", borderRadius: 6 }} labelFormatter={(v) => String(v).split("-").reverse().join("/")} formatter={(v) => [format(Number(v)), "Tokens"]} />
    <Bar dataKey="tokens" fill="var(--orange)" fillOpacity={0.75} radius={[3, 3, 0, 0]} maxBarSize={48} isAnimationActive={false} />
  </BarChart></ResponsiveContainer></div>;
}

export function Sparkline({ days }: { days: ClientUsageDay[] }) {
  return <div className="client-summary-sparkline"><ResponsiveContainer width="100%" height="100%"><AreaChart data={days}><Area dataKey="tokens" stroke="var(--orange)" fill="var(--client-tint)" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div>;
}

export function ModelList({ rows }: { rows: ClientModelUsage[] }) {
  const total = rows.reduce((s, r) => s + r.tokens, 0) || 1;
  if (!rows.length) return <div className="client-empty">Ainda não há uso registrado.</div>;
  return <div className="client-model-period-list">{rows.map((m) => { const pct = Math.round((m.tokens / total) * 1000) / 10; return <div key={m.model} className="client-model-period-row">
    <div className="client-model-period-head"><code>{m.model}</code><span>{compact(m.tokens)} · {pct}%</span></div>
    <div className="client-model-period-bar"><i style={{ width: `${Math.max(pct, 1.5)}%` }} /></div>
    <small>{format(m.requests)} {m.requests === 1 ? "requisição" : "requisições"}</small>
  </div>; })}</div>;
}

export function SupportPanel() {
  return <div className="client-workspace-support">
    <article><MessageSquare /><h2>Dúvida na configuração?</h2><p>Mande sua pergunta para o nosso atendimento.</p><Button className="client-primary" asChild><a href={plansSupportUrl("Olá! Preciso de ajuda com minha chave Tokens Pro.")} target="_blank" rel="noreferrer">Perguntar no WhatsApp <ArrowUpRight /></a></Button></article>
    <article><LifeBuoy /><h2>Grupo de suporte</h2><p>Converse com nossa equipe e outros clientes.</p><Button variant="outline" asChild><a href={SUPPORT_WHATSAPP} target="_blank" rel="noreferrer">Abrir WhatsApp <ArrowUpRight /></a></Button></article>
    <article><BookOpen /><h2>Documentação</h2><p>Claude Code, OpenCode e configuração da API Tokens Pro.</p><Button variant="outline" asChild><Link to="/docs">Ver documentação <ArrowRight /></Link></Button></article>
  </div>;
}

import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BookOpen, Check, Copy, KeyRound, LifeBuoy, MessageSquare } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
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

export function KeysPanel({ keys }: { keys: ClientKey[] }) {
  const { copied, copy } = useCopy();
  return <section className="client-section"><div className="client-section-heading"><div><h2>Chaves de API</h2><p>Suas credenciais de conexão. Por segurança, a chave completa só aparece uma vez, na entrega.</p></div><KeyRound size={20} /></div>
    {keys.length ? <div className="client-key-list">{keys.map((k) => <article key={k.id} className="client-panel client-key-card">
      <div className="client-section-heading"><div><h3>{k.planLabel}</h3><p>{k.name}</p></div><span className={k.status === "active" ? "client-badge" : "client-key-unavailable"}>{STATUS_LABEL[k.status]}</span></div>
      <div className="client-primary-key-input"><code>{k.keyPrefix}••••••••••••••••</code></div>
      <dl className="client-plan-reference-facts">
        <div><dt>Criada em</dt><dd>{brDate(k.createdAt)}</dd></div>
        <div><dt>Válida até</dt><dd>{k.expiresAt ? brDate(k.expiresAt) : "Sem vencimento"}</dd></div>
        <div><dt>Último uso</dt><dd>{brDate(k.lastUsedAt)}</dd></div>
        <div><dt>Tokens usados</dt><dd>{format(k.totalTokens)}</dd></div>
      </dl>
    </article>)}</div> : <div className="client-empty">Nenhuma chave ligada a este e-mail ainda.</div>}
    <div className="client-primary-key-input" style={{ marginTop: 16 }}><code>{GATEWAY_BASE_URL}</code><Button variant="outline" size="sm" onClick={() => void copy(GATEWAY_BASE_URL, "base")}>{copied === "base" ? <Check /> : <Copy />}{copied === "base" ? "Copiada" : "Copiar URL"}</Button></div>
  </section>;
}

const SNIPPETS = [
  { id: "ps", label: "Windows · PowerShell", code: `setx ANTHROPIC_BASE_URL "${GATEWAY_BASE_URL}"\nsetx ANTHROPIC_AUTH_TOKEN "SUA_CHAVE_sk-nx"` },
  { id: "sh", label: "macOS / Linux", code: `export ANTHROPIC_BASE_URL="${GATEWAY_BASE_URL}"\nexport ANTHROPIC_AUTH_TOKEN="SUA_CHAVE_sk-nx"` },
  { id: "oa", label: "OpenAI compatível (OpenCode, Codex, apps)", code: `URL base: ${OPENAI_BASE_URL}\nChave: SUA_CHAVE_sk-nx` },
];

export function ApiPanel({ model }: { model: string | undefined }) {
  const { copied, copy } = useCopy();
  return <section className="client-section"><div className="client-section-heading"><div><h2>Configuração</h2><p>Claude Code / OpenCode / OpenAI compatível</p></div></div>
    <div className="client-api-grid">{SNIPPETS.map((s) => <article key={s.id} className="client-panel">
      <div className="client-section-heading"><div><h3>{s.label}</h3></div><Button variant="outline" size="sm" onClick={() => void copy(s.code, s.id)}>{copied === s.id ? <Check /> : <Copy />}{copied === s.id ? "Copiado" : "Copiar"}</Button></div>
      <pre className="client-code">{s.code}</pre>
    </article>)}</div>
    <p className="client-info-band">Depois de configurar, feche e abra o terminal e rode <code>claude{model ? ` --model ${model}` : ""}</code>. <Link to="/docs">Ver documentação completa <ArrowRight size={14} /></Link></p>
  </section>;
}

export function AccountPanel({ name, email, verified, onLogout }: { name: string; email: string; verified: boolean; onLogout: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(""); setErr("");
    const attrs = { password: next, current_password: current } as Parameters<typeof supabase.auth.updateUser>[0];
    const { error } = await supabase.auth.updateUser(attrs);
    if (error) setErr("Não foi possível trocar a senha. Confira a senha atual."); else { setMsg("Senha alterada."); setCurrent(""); setNext(""); }
    setBusy(false);
  }
  return <section className="client-section"><div className="client-section-heading"><div><h2>Conta</h2><p>Seus dados de acesso.</p></div></div>
    <dl className="client-plan-reference-facts"><div><dt>Nome</dt><dd>{name}</dd></div><div><dt>E-mail</dt><dd>{email}</dd></div><div><dt>Verificação</dt><dd>{verified ? "E-mail confirmado" : "Pendente"}</dd></div></dl>
    <form className="client-panel client-password-form" onSubmit={save}>
      <h3>Trocar senha</h3>
      <label>Senha atual<input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
      <label>Nova senha<input type="password" required minLength={6} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></label>
      {err && <p className="client-error" role="alert">{err}</p>}{msg && <p className="client-notice" role="status">{msg}</p>}
      <div className="client-reference-plan-actions"><Button className="client-primary" type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar nova senha"}</Button><Button variant="outline" type="button" onClick={onLogout}>Sair da conta</Button></div>
    </form>
  </section>;
}

export function SupportPanel() {
  return <div className="client-workspace-support">
    <article><MessageSquare /><h2>Dúvida na configuração?</h2><p>Mande sua pergunta para o nosso atendimento.</p><Button className="client-primary" asChild><a href={plansSupportUrl("Olá! Preciso de ajuda com minha chave Tokens Pro.")} target="_blank" rel="noreferrer">Perguntar no WhatsApp <ArrowUpRight /></a></Button></article>
    <article><LifeBuoy /><h2>Grupo de suporte</h2><p>Converse com nossa equipe e outros clientes.</p><Button variant="outline" asChild><a href={SUPPORT_WHATSAPP} target="_blank" rel="noreferrer">Abrir WhatsApp <ArrowUpRight /></a></Button></article>
    <article><BookOpen /><h2>Documentação</h2><p>Claude Code, OpenCode e configuração da API Tokens Pro.</p><Button variant="outline" asChild><Link to="/docs">Ver documentação <ArrowRight /></Link></Button></article>
  </div>;
}

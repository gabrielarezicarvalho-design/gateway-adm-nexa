import { useMemo, useState } from "react";
import { Activity, CalendarDays, Clock, Database, Flame, KeyRound, Layers, MessageSquare, Star, Sun, Trophy, Zap } from "lucide-react";
import type { ClientDashboardData } from "@/lib/client-dashboard";
import { fillDays } from "@/lib/client-dashboard";
import { useLang } from "@/nexa-cloud/lib/i18n";

const fmt = (n: number) => Math.round(n).toLocaleString("pt-BR");
const compact = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : n >= 1e3 ? `${(n / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : fmt(n);
const brDay = (iso: string) => new Date(Date.parse(iso) - 3 * 3600_000).toISOString().slice(0, 10);
const PERIODS = [{ id: 1, label: "Hoje" }, { id: 7, label: "7 dias" }, { id: 30, label: "30 dias" }] as const;
const level = (v: number, max: number) => v <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));

export function ClientUsagePanel({ data }: { data: ClientDashboardData }) {
  const { lang } = useLang();
  const locale = lang === "en" ? "en-US" : "pt-BR";
  const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const [period, setPeriod] = useState<1 | 7 | 30>(30);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const m = useMemo(() => {
    const month = fillDays(data.daily, 30);
    const reqByDay = new Map<string, number>();
    for (const c of data.calls) { const d = brDay(c.at); reqByDay.set(d, (reqByDay.get(d) ?? 0) + 1); }
    const today = month.at(-1)?.day ?? brDay(new Date().toISOString());
    const sum = (n: number) => month.slice(-n).reduce((s, d) => s + d.tokens, 0);
    const reqs = (n: number) => month.slice(-n).reduce((s, d) => s + (reqByDay.get(d.day) ?? 0), 0);
    return { month, reqByDay, today, sum, reqs };
  }, [data]);

  const days = m.month.slice(-period);
  const pTokens = m.sum(period), pReqs = m.reqs(period);
  const active = days.filter((d) => d.tokens > 0 || (m.reqByDay.get(d.day) ?? 0) > 0);
  let best = 0, run = 0; for (const d of days) { run = d.tokens > 0 ? run + 1 : 0; best = Math.max(best, run); }
  let cur = 0; for (let i = m.month.length - 1; i >= 0 && (m.month[i]?.tokens ?? 0) > 0; i--) cur++;
  const top = days.reduce((a, d) => d.tokens > a.tokens ? d : a, { day: "", tokens: 0 });
  const since = new Date(Date.now() - period * 864e5).toISOString();
  const pCalls = data.calls.filter((c) => c.at >= since);
  const favMap = new Map<string, number>(); for (const c of pCalls) favMap.set(c.model, (favMap.get(c.model) ?? 0) + 1);
  const fav = [...favMap].sort((a, b) => b[1] - a[1])[0];
  const totalReqs = data.keys.reduce((s, k) => s + k.totalRequests, 0);
  const totalTokens = data.keys.reduce((s, k) => s + k.totalTokens, 0);
  const activeKeys = data.keys.filter((k) => k.status === "active");
  const max30 = Math.max(...m.month.map((d) => d.tokens), 0);
  const last12 = m.month.slice(-12), max12 = Math.max(...last12.map((d) => d.tokens), 0);
  const todayTokens = m.month.at(-1)?.tokens ?? 0, week = m.sum(7);
  const weekMax = Math.max(...m.month.slice(-7).map((d) => d.tokens), 0);
  const todayCalls = data.calls.filter((c) => brDay(c.at) === m.today);
  const timed = todayCalls.filter((c) => c.ms != null);
  const avgMs = timed.length ? timed.reduce((s, c) => s + (c.ms ?? 0), 0) / timed.length : null;
  const cacheCalls = data.calls.filter((c) => c.cache > 0), cacheTokens = cacheCalls.reduce((s, c) => s + c.cache, 0);
  const main = activeKeys[0] ?? data.keys[0];
  const remaining = main?.limit == null ? null : Math.max(0, main.limit - main.used);
  const avgDay = m.sum(30) / 30;
  const health = remaining == null ? "Ilimitado" : main && main.limit && remaining / main.limit < 0.15 ? "Baixo" : "Saudável";
  const shown = (onlyErrors ? data.calls.filter((c) => c.status != null && (c.status < 200 || c.status >= 300)) : data.calls).slice(0, 100);
  const weeks = Array.from({ length: 4 }, (_, w) => m.month.slice(2 + w * 7, 9 + w * 7));

  return <div className="cu">
    <header className="client-models-heading"><div><h2>Uso</h2><p>Cada pedido que você fez e como ele se distribui.</p></div></header>
    <div className="cu-top">
      {[
        [MessageSquare, "COMANDOS HOJE", fmt(m.reqByDay.get(m.today) ?? 0), "Hoje · horário de Brasília", true],
        [Activity, "COMANDOS TOTAIS", fmt(totalReqs), "Todos os pedidos registrados"],
        [Zap, "TOKENS PROCESSADOS", fmt(totalTokens), "Entrada + saída"],
        [KeyRound, "CHAVES ATIVAS", fmt(activeKeys.length), "Credenciais disponíveis"],
        [Layers, "MODELOS USADOS", fmt(data.modelUsage.length), "Modelos distintos nos pedidos"],
      ].map(([Icon, t, v, s, accent]) => { const I = Icon as typeof Zap; return <article key={t as string} className={accent ? "is-accent" : undefined}><div><span>{t as string}</span><i><I size={15} /></i></div><strong>{v as string}</strong><small>{s as string}</small></article>; })}
    </div>

    <section className="cu-card">
      <div className="cu-head"><div><h3>Histórico de uso</h3><p>{fmt(pReqs)} requisições no período</p></div>
        <div className="cu-tabs" role="tablist">{PERIODS.map((p) => <button key={p.id} role="tab" aria-selected={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}{["3 meses", "6 meses", "1 ano"].map((l) => <button key={l} disabled>{l}</button>)}</div></div>
      <div className="cu-stats">
        {[
          [Activity, "Requisições", fmt(pReqs), period === 1 ? "hoje" : `nos últimos ${period} dias`],
          [Database, "Tokens", compact(pTokens), "entrada + saída"],
          [CalendarDays, "Dias ativos", fmt(active.length), `de ${period} dias`],
          [Flame, "Sequência atual", `${cur} dias`, "seguidos com uso"],
          [Trophy, "Melhor sequência", `${best} dias`, "no período selecionado"],
          [Sun, "Melhor dia", top.tokens ? dayLabel(top.day) : "—", top.tokens ? `${fmt(top.tokens)} tokens` : "sem uso"],
          [Star, "Modelo favorito", fav?.[0] ?? "—", fav ? `${fmt(fav[1])} requisições no período` : "sem pedidos"],
        ].map(([Icon, t, v, s]) => { const I = Icon as typeof Zap; return <div key={t as string}><span><I size={14} />{t as string}</span><strong>{v as string}</strong><small>{s as string}</small></div>; })}
      </div>
      <div className="cu-heat">{m.month.map((d) => <i key={d.day} data-l={level(d.tokens, max30)} title={`${dayLabel(d.day)} · ${fmt(d.tokens)} tokens`} />)}</div>
      <div className="cu-foot"><div><small>{dayLabel(m.month[0]?.day ?? m.today)} — {dayLabel(m.today)} · Brasília</small><small>Histórico diário disponível: últimos 30 dias.</small></div><Legend /></div>
    </section>

    <div className="cu-grid">
      <div className="cu-col">
        <section className="cu-card"><h4>TOTAL DE TOKENS</h4><p className="cu-big">{fmt(totalTokens)} <small>tokens</small></p>
          <div className="cu-bars">{last12.map((d) => <i key={d.day} data-l={level(d.tokens, max12)} title={`${dayLabel(d.day)} · ${fmt(d.tokens)}`} />)}</div>
          <div className="cu-triple"><div><h5>HOJE</h5><b>{fmt(todayTokens)}</b></div><div><h5>7 DIAS</h5><b>{fmt(week)}</b></div><div><h5>PICO DIÁRIO</h5><b>{fmt(max30)}</b></div></div>
          <small className="cu-note">Cada bloco é um dia · últimos 12 dias</small></section>
        <section className="cu-card"><h4>POR MODELO</h4><table className="cu-table"><thead><tr><th>MODELO</th><th>TOKENS</th><th>PEDIDOS</th></tr></thead><tbody>
          {data.modelUsage.length ? data.modelUsage.map((r) => <tr key={r.model}><td><code>{r.model}</code></td><td>{fmt(r.tokens)}</td><td>{fmt(r.requests)}</td></tr>) : <tr><td colSpan={3}>Sem uso registrado</td></tr>}</tbody></table></section>
      </div>
      <div className="cu-col">
        <section className="cu-card"><div className="cu-head"><h4>SALDO ATUAL</h4><span className="cu-pill">{health}</span></div>
          <p className="cu-big cu-accent">{remaining == null ? (main?.daily ? "Por ciclo" : "Ilimitado") : fmt(remaining)} {remaining != null && <small>tokens</small>}</p>
          <div className="cu-progress"><i style={{ width: `${main?.limit ? Math.max(0, 100 - (main.used / main.limit) * 100) : 100}%` }} /></div>
          <small className="cu-note">{main?.daily ? main.carryover ? "Saldo restante preservado; renova assim que acabar" : <>Renovação prevista: <b>{main.resetsAt ? new Date(main.resetsAt).toLocaleString(locale, { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) : "—"}</b></> : remaining != null && avgDay > 0 ? <>Dura cerca de <b>{fmt(remaining / avgDay)} dias</b> no seu ritmo atual</> : "Sem consumo médio para estimar a duração"}</small>
          <div className="cu-pair"><div><h5>MÉDIA POR DIA</h5><b>{fmt(avgDay)}</b></div><div><h5>DIAS COM USO</h5><b>{m.month.filter((d) => d.tokens > 0).length} <small>/ 30</small></b></div></div>
          <div className="cu-week"><div className="cu-head"><h5>ATIVIDADE</h5><small>4 semanas</small></div>
            <div className="cu-wgrid">{(lang === "en" ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "T", "Q", "Q", "S", "S", "D"]).map((l, i) => <span key={i}>{l}</span>)}{weeks.flat().map((d) => <i key={d.day} data-l={level(d.tokens, max30)} title={dayLabel(d.day)} />)}</div><Legend /></div>
          <small className="cu-note">{main ? `Plano: ${main.planLabel}. O saldo acompanha o ciclo da sua chave; a validade não muda.` : "Nenhuma chave ligada à sua conta."}</small></section>
        <section className="cu-card"><h4>POR DIA</h4><table className="cu-table"><thead><tr><th>DIA</th><th>TOKENS</th><th>PEDIDOS</th></tr></thead><tbody>
          {m.month.filter((d) => d.tokens > 0).reverse().map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td>{fmt(d.tokens)}</td><td>{fmt(m.reqByDay.get(d.day) ?? 0)}</td></tr>)}
          {!m.month.some((d) => d.tokens > 0) && <tr><td colSpan={3}>Sem uso registrado</td></tr>}</tbody></table></section>
      </div>
    </div>

    <section className="cu-card"><h3>Cache</h3><p className="cu-sub">Parte da entrada que o servidor reaproveitou de pedidos anteriores.</p>
      <div className="cu-three">
        <div><span><Database size={14} />Lidos do cache</span><strong>{fmt(cacheTokens)}</strong><small>{fmt(cacheCalls.length)} pedidos com cache</small></div>
        <div><span><Zap size={14} />Tokens poupados</span><strong>{fmt(cacheTokens * 0.9)}</strong><small>Não saíram do seu saldo</small></div>
        <div><span><Star size={14} />Pedidos com cache</span><strong>{data.calls.length ? `${Math.round((cacheCalls.length / data.calls.length) * 100)}%` : "0%"}</strong><small>Dos pedidos dos últimos 30 dias</small></div>
      </div><small className="cu-note">Só conta quando o fornecedor informa o cache. Gravar no cache conta como entrada normal.</small></section>

    <section className="cu-card"><div className="cu-head"><div><h3>// Chamadas</h3><p className="cu-sub">Cada chamada à API, com status, tempo, tokens e modelo.</p></div><label className="cu-check"><input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} />Só erros</label></div>
      <small className="cu-note">Últimas {fmt(shown.length)} chamadas</small>
      <div className="cu-scroll"><table className="cu-table cu-calls"><thead><tr><th>CONCLUÍDA EM</th><th>ENTRADA</th><th>CACHE</th><th>SAÍDA</th><th>TEMPO</th><th>MODELO</th><th>STATUS</th></tr></thead><tbody>
        {shown.map((c, i) => { const ok = c.status != null && c.status >= 200 && c.status < 300; return <tr key={i}><td>{new Date(c.at).toLocaleString(locale, { timeZone: "America/Sao_Paulo" })}</td><td>{c.input ? fmt(c.input) : "—"}</td><td>{c.cache ? fmt(c.cache) : "—"}</td><td>{c.output ? fmt(c.output) : "—"}</td><td>{c.ms != null ? `${(c.ms / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} s` : "—"}</td><td><code>{c.model}</code></td><td><span className={c.status == null ? "cu-st is-wait" : ok ? "cu-st" : "cu-st is-err"}>{c.status == null ? "Em andamento" : ok ? "Sucesso" : `Erro ${c.status}`}</span></td></tr>; })}
        {!shown.length && <tr><td colSpan={7}>Nenhuma chamada registrada</td></tr>}</tbody></table></div></section>

    <section className="cu-card"><h3>Por período</h3><p className="cu-sub">Tokens contados em cada intervalo</p>
      <div className="cu-three">{[[1, "Hoje"], [7, "Últimos 7 dias"], [30, "Últimos 30 dias"]].map(([n, l]) => <div key={l}><span>{l}</span><strong>{fmt(m.sum(n as number))}</strong><small>{fmt(m.reqs(n as number))} requisições</small></div>)}</div>
      <div className="cu-head"><small>Hoje</small><b>{fmt(todayTokens)}</b></div>
      <div className="cu-progress is-soft"><i style={{ width: `${weekMax ? (todayTokens / weekMax) * 100 : 0}%` }} /></div>
      <small className="cu-note">Hoje em relação ao dia de maior consumo da semana.</small></section>

    <div className="cu-today">
      <article><span><Activity size={14} />REQUISIÇÕES</span><strong>{fmt(todayCalls.length)}</strong><small>Hoje</small></article>
      <article><span><Database size={14} />TOKENS</span><strong>{fmt(todayTokens)}</strong><small>Entrada + saída, hoje</small></article>
      <article><span><Clock size={14} />TEMPO MÉDIO</span><strong>{avgMs == null ? "—" : `${(avgMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`}</strong><small>{avgMs == null ? "Sem tempos registrados hoje" : "Por chamada, hoje"}</small></article>
    </div>
  </div>;
}

function Legend() { return <div className="cu-legend">Menos{[0, 1, 2, 3, 4].map((l) => <i key={l} data-l={l} />)}Mais</div>; }

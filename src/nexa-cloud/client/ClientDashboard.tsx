import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, ArrowUpRight, Braces, Gauge, Info, KeyRound, Menu, PlugZap, RefreshCw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getClientDashboard } from "@/lib/client-dashboard.functions";
import { fillDays } from "@/lib/client-dashboard";
import { GATEWAY_BASE_URL } from "@/lib/gateway-config";
import { LanguageToggle } from "@/nexa-cloud/components/LanguageToggle";
import { ACCOUNT_SECTIONS, ClientSidebar, SECTIONS } from "./ClientSidebar";
import { brDate, compact, format, ModelList, STATUS_LABEL, SupportPanel, Sparkline, UsageChart, useCopy } from "./ClientPanels";
import { ClientModelsPanel } from "./ClientModelsPanel";
import { ClientKeysPanel } from "./ClientKeysPanel";
import { ClientConfigurationPanel } from "./ClientConfigurationPanel";
import { ClientPlanPanel } from "./ClientPlanPanel";
import { ClientAccountPanel } from "./ClientAccountPanel";

const LABELS: Record<string, string> = Object.fromEntries([...SECTIONS, ...ACCOUNT_SECTIONS].map((s) => [s.id, s.label]));

/** Painel do cliente (/minha-chave), igual ao Nexa Cloud, com dados reais das chaves ligadas ao e-mail. */
export function ClientDashboard({ user }: { user: User }) {
  const qc = useQueryClient();
  const fetchDashboard = useServerFn(getClientDashboard);
  const { data, error, isPending, refetch, isFetching } = useQuery({ queryKey: ["client-dashboard", user.id], queryFn: () => fetchDashboard(), refetchInterval: 15000 });
  const [tab, setTab] = useState("painel");
  const [menuOpen, setMenuOpen] = useState(false);
  const { copied, copy } = useCopy();
  const select = (id: string) => { setTab(id); setMenuOpen(false); };
  async function logout() { await qc.cancelQueries({ queryKey: ["client-dashboard"] }); await supabase.auth.signOut(); qc.removeQueries({ queryKey: ["client-dashboard"] }); }

  const name = data?.name ?? String(user.user_metadata?.["display_name"] ?? user.email?.split("@")[0] ?? "cliente");
  const first = name.split(" ")[0] ?? name;
  const keys = data?.keys ?? [];
  const active = keys.filter((k) => k.status === "active");
  const main = active[0] ?? keys[0];
  const week = fillDays(data?.daily ?? [], 7);
  const month = fillDays(data?.daily ?? [], 30);
  const weekTokens = week.reduce((s, d) => s + d.tokens, 0);
  const todayTokens = week.at(-1)?.tokens ?? 0;
  const daysLeft = main?.expiresAt ? Math.max(0, Math.ceil((Date.parse(main.expiresAt) - Date.now()) / 864e5)) : null;
  const today = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "long" });

  return <div className="client-page client-workspace">
    {menuOpen && <Button variant="ghost" className="client-workspace-overlay" aria-label="Fechar menu" onClick={() => setMenuOpen(false)} />}
    <ClientSidebar active={tab} open={menuOpen} onSelect={select} name={name} email={data?.email ?? user.email ?? ""} planKey={main} loading={isPending} onLogout={() => void logout()} />
    <div className="client-workspace-content">
      <header className="client-workspace-topbar"><div><Button variant="ghost" size="icon-sm" className="client-workspace-menu" aria-label={menuOpen ? "Fechar menu" : "Abrir menu"} onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? <X /> : <Menu />}</Button><h1>{LABELS[tab]}</h1></div>
        <div className="client-topbar-actions"><LanguageToggle /><span className="client-topbar-user"><span className="client-avatar">{first.slice(0, 2).toUpperCase()}</span>{first}</span>{data?.verified && <span className="client-badge client-topbar-verified"><ShieldCheck size={12} />Verificada</span>}<Button variant="outline" size="sm" onClick={() => select("api")}><Braces />Integrações</Button></div>
      </header>
      <main className="client-dashboard">
        {isPending ? <div className="client-empty">Carregando suas chaves e consumo…</div>
          : error ? <div className="client-empty"><p role="alert">Não foi possível carregar seus dados.</p><Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button></div>
          : <>
            {!data.verified && <p className="client-info-band"><Info size={15} />Confirme seu e-mail pelo link que enviamos para ver suas chaves.</p>}
            {data.verified && !keys.length && <p className="client-info-band"><Info size={15} />Nenhuma chave ligada a {data.email} ainda. Depois da compra, nossa equipe liga sua chave a este e-mail. <Link to="/planos">Ver planos <ArrowUpRight size={14} /></Link></p>}

            {tab === "painel" && <>
              <div className="client-greeting client-reference-greeting"><div><div className="client-greeting-date"><time>{today}</time><span className="client-badge">{active.length ? "Plano ativo" : "Sem plano ativo"}</span></div><h2>Olá, {first}</h2><p>Uso da conta em tempo real e parâmetros de conexão.</p></div>
                <div className="client-greeting-actions"><Button variant="outline" size="sm" onClick={() => select("api")}><Braces />Integrações</Button><Button className="client-primary" size="sm" onClick={() => select("plano")}>Meu plano</Button><Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={isFetching ? "animate-spin" : undefined} />Atualizar</Button></div></div>

              <section className="client-primary-key" aria-labelledby="primary-key-title">
                <div className="client-section-heading"><div><h2 id="primary-key-title">Chave principal</h2><p>Chave e URL base para os formatos Anthropic e OpenAI.</p></div><span className={main?.status === "active" ? "client-badge" : "client-key-unavailable"}>{main ? STATUS_LABEL[main.status] : "Sem chave"}</span></div>
                <div className="client-primary-key-fields">
                  <div><label>Chave da API</label><div className="client-primary-key-input"><code>{main ? `${main.keyPrefix}••••••••••••••••` : "Sua chave aparecerá aqui depois da compra"}</code></div></div>
                  <div><label>URL base</label><div className="client-primary-key-input"><code>{GATEWAY_BASE_URL}</code><Button variant="outline" size="sm" onClick={() => void copy(GATEWAY_BASE_URL, "base")}>{copied === "base" ? "Copiada" : "Copiar URL"}</Button></div></div>
                </div>
                <div className="client-primary-key-footer"><div><span>Anthropic <code>/v1/messages</code></span><span>OpenAI <code>/v1/chat/completions</code></span></div><div><Button variant="link" size="sm" onClick={() => select("chaves")}>Gerenciar chaves</Button><Button variant="link" size="sm" onClick={() => select("api")}>Configurar suas ferramentas <ArrowRight /></Button></div></div>
              </section>

              <section className="client-overview-summary" aria-label="Resumo do consumo">
                <div className="client-summary-today"><span className="client-summary-ring"><Gauge size={26} /></span><div><small>HOJE · BRASÍLIA</small><strong>{format(todayTokens)}</strong><small>Tokens utilizados na conta</small></div></div>
                <div><small>SEMANA</small><strong>{compact(weekTokens)}</strong><small>{format(weekTokens)} tokens nos últimos 7 dias</small><Sparkline days={week} /></div>
                <div><small>REQUISIÇÕES</small><strong>{format(keys.reduce((s, k) => s + k.totalRequests, 0))}</strong><small>Total da conta</small></div>
                <div><small>VALIDADE</small><strong>{daysLeft == null ? main ? "Sem vencimento" : "—" : `${daysLeft} dias`}</strong><small>{main?.expiresAt ? `Até ${brDate(main.expiresAt)}` : "Validade do plano"}</small><div className="client-summary-plan"><span>{main?.planLabel ?? "Sem plano"}</span><Button variant="link" size="sm" onClick={() => select("plano")}>Gerenciar</Button></div></div>
              </section>

              <div className="client-reference-charts">
                <section className="client-section client-activity-chart"><div className="client-section-heading"><div><h2>Uso</h2><p>Últimos 7 dias · {compact(weekTokens)} tokens · média de {compact(weekTokens / 7)}/dia</p></div></div><UsageChart days={week} /><Button variant="link" size="sm" onClick={() => select("uso")}>Ver histórico completo <ArrowRight /></Button></section>
                <section className="client-section client-panel client-model-period"><div className="client-section-heading"><div><h2>Modelos utilizados</h2><p>Tokens por modelo desde o início</p></div></div><ModelList rows={data.modelUsage} /></section>
              </div>

              <div className="client-reference-shortcuts">
                <Button variant="ghost" onClick={() => select("api")}><span className="client-shortcut-icon"><PlugZap /></span><span><strong>Configure suas ferramentas</strong><small>Claude Code · OpenCode · Codex</small></span><ArrowRight /></Button>
                <Button variant="ghost" onClick={() => select("chaves")}><span className="client-shortcut-icon"><KeyRound /></span><span><strong>Chaves de API</strong><small>{active.length} {active.length === 1 ? "chave ativa" : "chaves ativas"}</small></span><ArrowRight /></Button>
              </div>
            </>}

            {tab === "uso" && <section className="client-section"><div className="client-section-heading"><div><h2>Histórico de uso</h2><p>Últimos 30 dias · {format(month.reduce((s, d) => s + d.tokens, 0))} tokens</p></div><Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={isFetching ? "animate-spin" : undefined} />Atualizar</Button></div><UsageChart days={month} height={300} /><h3 style={{ marginTop: 24 }}>Por modelo</h3><ModelList rows={data.modelUsage} /></section>}

            {tab === "modelos" && <ClientModelsPanel keys={keys} />}
            {tab === "chaves" && <ClientKeysPanel keys={keys} />}
            {tab === "api" && <ClientConfigurationPanel keys={keys} />}
            {tab === "plano" && <ClientPlanPanel keys={keys} refreshing={isFetching} onRefresh={() => void refetch()} />}
            {tab === "conta" && <ClientAccountPanel user={user} name={name} email={data.email} keyStatus={main ? STATUS_LABEL[main.status] : "Sem chave"} onLogout={() => void logout()} />}
            {tab === "suporte" && <SupportPanel />}
          </>}
        <footer className="client-footer"><span className="client-footer-copy">© 2026 TOKENS PRO. Todos os direitos reservados.</span><nav className="client-footer-nav"><Link to="/termos">Termos de uso</Link><Link to="/reembolso">Reembolso</Link></nav><small className="client-footer-credit">Desenvolvido pela Nexa Pro</small></footer>
      </main>
    </div>
  </div>;
}

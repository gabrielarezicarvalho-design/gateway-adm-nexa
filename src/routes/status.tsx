import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, ArrowUpRight, Gauge, Lock, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BackButton, Brand, NexaScope, PagesFooter, SUPPORT_WHATSAPP } from "@/nexa-cloud/components/PageShell";
import { getPublicStatus } from "@/lib/status-page.functions";
import { availability, barState, formatPercent, liveState, type BarState } from "@/lib/status-rules";
import "@/nexa-cloud/nexa-cloud.css";
import "@/nexa-cloud/nexa-pages.css";

export const Route = createFileRoute("/status")({
  head: () => ({ meta: [
    { title: "Status — Tokens Pro" },
    { name: "description", content: "Disponibilidade do gateway, nível de serviço e privacidade na Tokens Pro." },
    { property: "og:title", content: "Status — Tokens Pro" },
    { property: "og:description", content: "Consulte a disponibilidade do gateway, o nível de serviço e como exercer seus direitos sobre dados pessoais." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: StatusPage,
});

const BAR_LABELS: Record<BarState, string> = { none: "Sem pedidos", ok: "Normal", partial: "Instabilidade parcial", fail: "Maioria dos pedidos com erro" };
const RANGE_LABELS: Record<string, string> = { "24h": "24 horas", "7d": "7 dias", "30d": "30 dias" };

function formatStamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

function StatusPage() {
  const status = useQuery({ queryKey: ["public-status"], queryFn: () => getPublicStatus(), refetchInterval: 30000, retry: false });
  const s = status.data;
  const live = liveState(s?.recentRequests ?? 0, s?.recentFailures ?? 0);

  return <NexaScope><div id="topo" className="gateway-home status-page">
    <header className="site-header status-header"><div className="wide header-inner">
      <Brand />
      <nav aria-label="Navegação principal">
        <Link to="/termos" className="status-nav-link">Termos de uso</Link>
        <BackButton />
      </nav>
    </div></header>

    <main className="wide">
      <section className="status-hero">
        <p className="eyebrow"><ShieldCheck size={15} />CENTRAL DE TRANSPARÊNCIA</p>
        <h1>Confiança começa<br />com transparência.</h1>
        <p>Consulte a disponibilidade do gateway, entenda o nível de serviço e saiba como exercer seus direitos sobre dados pessoais.</p>
        <div className="status-pills">
          <a href="#uptime"><Activity size={15} />Uptime</a>
          <a href="#sla"><Gauge size={15} />SLA</a>
          <a href="#privacidade"><Lock size={15} />Privacidade e LGPD</a>
        </div>
      </section>

      <section id="uptime" className="status-card status-reference-card">
        <div className="status-card-head">
          <h2>Disponibilidade do gateway</h2>
          <span className={`status-live is-${live}`}><i aria-hidden="true" />{live === "up" ? "Gateway respondendo" : live === "down" ? "Gateway indisponível" : "Sem pedidos nos últimos 15 minutos"}</span>
          <Button variant="outline" className="status-refresh" onClick={() => void status.refetch()} disabled={status.isFetching}><RefreshCw className={status.isFetching ? "animate-spin" : ""} />Atualizar status</Button>
        </div>
        {status.isError && <p className="status-note">Não foi possível carregar o status agora. Tente atualizar em instantes.</p>}
        <div className="status-metrics">
          <div><small>TEMPO DE RESPOSTA</small><b>{s?.latencyMs != null ? `${(s.latencyMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s` : "—"}</b></div>
          <div><small>ÚLTIMO PEDIDO</small><b>{formatStamp(s?.lastAt)}</b></div>
        </div>
        <p className="status-note">Os números vêm dos pedidos reais feitos pelos clientes ao gateway. Só contamos como falha quando o gateway devolve erro do servidor (5xx) depois de tentar todos os modelos do combo. Erros do próprio cliente, como chave bloqueada ou limite por minuto, não contam. Esta página atualiza a cada 30 segundos.</p>
        <div className="status-ranges">
          {(s?.ranges ?? []).map(r => <div className="status-range" key={r.key}>
            <small>{RANGE_LABELS[r.key]}</small>
            <b>{formatPercent(availability(r.requests, r.failures))}</b>
            <span>Pedidos: {r.requests.toLocaleString("pt-BR")}</span>
            <span>Falhas do servidor: {r.failures.toLocaleString("pt-BR")}</span>
          </div>)}
        </div>
        <div className="status-bars" aria-label="Disponibilidade nos últimos 30 dias">
          {(s?.days ?? []).map(d => { const st = barState(d.requests, d.failures); return <i key={d.day} className={`is-${st}`} title={`${d.day} UTC · ${BAR_LABELS[st]} · ${d.requests} pedidos, ${d.failures} falhas`} />; })}
        </div>
        <div className="status-legend">
          <span><b style={{ background: "var(--client-dot-green)" }} />Normal</span>
          <span><b style={{ background: "var(--client-dot-amber)" }} />Instabilidade parcial</span>
          <span><b style={{ background: "var(--client-danger)" }} />Maioria com erro</span>
          <span><b style={{ background: "var(--paper-dark)" }} />Sem pedidos</span>
        </div>
        <p className="status-note">Disponibilidade = pedidos sem erro do servidor ÷ pedidos concluídos. Dias sem pedidos ficam sem dados. Os dias seguem o horário UTC.</p>
        <p className="status-note">Medição desde: {formatStamp(s?.since)}</p>
      </section>

      <section id="sla" className="status-card">
        <h2>Nível de serviço (SLA)</h2>
        <div className="status-cols">
          <div><h3>Disponibilidade e dependências</h3><p>O acesso depende da infraestrutura da Tokens Pro e dos provedores de modelos. Um gateway acessível não garante que todos os modelos estejam disponíveis. Manutenções e falhas de terceiros podem afetar o serviço.</p></div>
          <div><h3>Condições aplicáveis</h3><p>Consulte os termos de uso e qualquer acordo específico da sua contratação para conhecer as condições aplicáveis. Esta página não estabelece uma nova garantia percentual de uptime, prazo de resolução ou política de créditos.</p></div>
          <div><h3>Como reportar uma falha</h3><p>Informe ao suporte o horário e fuso, o modelo utilizado, o código do erro e o identificador da requisição, quando disponível. Não envie sua senha, chave de API ou conteúdo pessoal desnecessário.</p></div>
        </div>
        <div className="status-actions">
          <Link to="/termos">Consultar termos de uso <ArrowRight size={14} /></Link>
          <a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer">Falar com o suporte <ArrowUpRight size={14} /></a>
        </div>
      </section>

      <section id="privacidade" className="status-card">
        <h2>Privacidade e LGPD</h2>
        <div className="status-cols2">
          <div><h3>Dados usados pelo serviço</h3><p>A plataforma utiliza informações de cadastro, cobrança e uso para oferecer acesso, processar pagamentos e proteger o serviço. As solicitações enviadas aos modelos são processadas pelos provedores envolvidos na resposta.</p></div>
          <div><h3>Cookies e tecnologias de medição</h3><p>O site utiliza cookies para sessão, preferência de idioma e atribuição de campanhas. Para esclarecer o tratamento desses dados, entre em contato pelo canal abaixo.</p></div>
          <div><h3>Seus direitos</h3><p>Nos termos da LGPD, você pode solicitar confirmação e acesso aos dados, correção, informações sobre compartilhamento e, nas hipóteses aplicáveis, portabilidade, anonimização, bloqueio ou eliminação. Também pode revogar o consentimento quando essa for a base do tratamento.</p></div>
          <div><h3>Solicitações e conservação</h3><p>Envie sua solicitação pelo canal de suporte e descreva o direito que deseja exercer. Pode ser necessário confirmar sua identidade. A eliminação está sujeita às hipóteses legais de conservação; solicite ao suporte detalhes sobre os dados e prazos aplicáveis ao seu caso.</p></div>
        </div>
        <div className="status-help">
          <div><b>Precisa de ajuda com seus dados?</b><p>Use o canal de suporte para encaminhar dúvidas e solicitações de privacidade.</p></div>
          <Button asChild className="gateway-button"><a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer">Solicitar atendimento de privacidade <ArrowRight size={15} /></a></Button>
        </div>
        <a className="status-anpd" href="https://www.gov.br/anpd/pt-br" target="_blank" rel="noopener noreferrer">Conheça seus direitos no site da ANPD <ArrowUpRight size={14} /></a>
      </section>

      <section className="status-cta">
        <h2>Seu próximo projeto começa aqui.</h2>
        <p>Escolha um plano, cole a chave no Claude Code ou no OpenCode e continue programando.</p>
        <div className="status-actions">
          <Button asChild className="gateway-button"><Link to="/planos">Ver planos <ArrowRight size={15} /></Link></Button>
          <Button asChild variant="outline"><Link to="/docs">Ler a documentação</Link></Button>
        </div>
      </section>
    </main>

    <PagesFooter top />
  </div></NexaScope>;
}

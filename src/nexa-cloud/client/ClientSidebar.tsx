import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BarChart3, BookOpen, Home, KeyRound, Layers, LifeBuoy, LogOut, SlidersHorizontal, Store, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoAsset from "@/assets/nexa_cloud_logo.png.asset.json";
import { SUPPORT_WHATSAPP } from "@/nexa-cloud/components/PageShell";
import type { ClientKey } from "@/lib/client-dashboard";
import { ClientPanelButton } from "./ClientPanelButton";

export const SECTIONS = [
  { id: "painel", label: "Visão geral", icon: Home },
  { id: "uso", label: "Uso", icon: BarChart3 },
  { id: "modelos", label: "Modelos", icon: Layers },
  { id: "chaves", label: "Chaves de API", icon: KeyRound },
  { id: "api", label: "Configuração", icon: SlidersHorizontal },
] as const;
export const ACCOUNT_SECTIONS = [
  { id: "plano", label: "Seu plano", icon: Store },
  { id: "conta", label: "Conta", icon: UserRound },
  { id: "suporte", label: "Suporte", icon: LifeBuoy },
] as const;

const compact = (n: number) => new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const format = (n: number) => new Intl.NumberFormat("pt-BR").format(n);

type Props = { userId: string; active: string; open: boolean; onSelect: (id: string) => void; name: string; email: string; planKey: ClientKey | undefined; loading: boolean; onLogout: () => void };

export function ClientSidebar({ userId, active, open, onSelect, name, email, planKey, loading, onLogout }: Props) {
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "TP";
  const planActive = planKey?.status === "active";
  const item = ({ id, label, icon: Icon }: { id: string; label: string; icon: typeof Home }) => (
    <Button key={id} variant="ghost" className={`${active === id ? "is-active" : ""} ${id === "chaves" || id === "plano" ? "client-nav-divider" : ""}`} onClick={() => onSelect(id)} aria-pressed={active === id}><Icon />{label}</Button>
  );
  return <aside className={`client-workspace-sidebar ${open ? "is-open" : ""}`}>
    <div className="client-workspace-brand"><Link to="/tokens-pro" className="brand"><img src={logoAsset.url} alt="Tokens Pro" />TOKENS <em>PRO</em></Link></div>
    <nav className="client-workspace-nav" aria-label="Seções do painel">
      <span className="client-nav-heading">Operação</span>
      {SECTIONS.slice(0, 3).map(item)}
      <span className="client-nav-heading">Acesso</span>
      {SECTIONS.slice(3).map(item)}
      <Button variant="ghost" asChild><Link to="/docs"><BookOpen />Documentação API</Link></Button>
      <Button variant="ghost" asChild><a href={SUPPORT_WHATSAPP} target="_blank" rel="noreferrer"><LifeBuoy />Canal no WhatsApp<ArrowUpRight /></a></Button>
      <span className="client-nav-heading">Conta</span>
      {ACCOUNT_SECTIONS.map(item)}
      <ClientPanelButton userId={userId} />
    </nav>
    <div className="client-workspace-bottom">
      <div className="client-workspace-quota">
        <small className="client-sidebar-plan"><span>★ Plano</span><b>{planKey?.planLabel ?? "Tokens Pro"}</b></small>
        <strong>{loading ? "Carregando…" : planKey ? planKey.limit != null ? `${compact(planKey.limit)} tokens${planKey.daily ? "/dia" : ""}` : "Uso livre no plano" : "Sem plano contratado"}</strong>
        {!loading && planKey && <small>{format(planKey.used)} utilizados{planKey.daily ? " hoje" : ""}</small>}
        <div className="client-sidebar-plan-footer">
          <span className={`client-sidebar-plan-status ${planActive ? "is-active" : ""}`}><i aria-hidden="true" />{loading ? "Carregando" : planActive ? "Ativo" : "Inativo"}</span>
          <Button variant="outline" size="sm" onClick={() => onSelect("plano")}>Gerenciar <ArrowRight /></Button>
        </div>
      </div>
      <Button variant="outline" className="client-sidebar-help" asChild><a href={SUPPORT_WHATSAPP} target="_blank" rel="noreferrer"><LifeBuoy /><span><strong>Precisa de ajuda?</strong><small>Fale com a nossa equipe</small></span></a></Button>
      <div className="client-workspace-profile">
        <span className="client-avatar">{initials}</span>
        <div><strong>{name}</strong><small>{email}</small></div>
        <Button variant="ghost" size="icon-sm" onClick={onLogout} title="Sair da conta" aria-label="Sair da conta"><LogOut /></Button>
      </div>
    </div>
  </aside>;
}

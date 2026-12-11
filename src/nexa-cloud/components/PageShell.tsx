import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, FileText, ShieldCheck, Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import iconAsset from "@/assets/nexa_cloud_logo.png.asset.json";
import { LanguageProvider } from "@/nexa-cloud/lib/i18n";
import { LanguageToggle } from "./LanguageToggle";

export const SUPPORT_WHATSAPP = "https://chat.whatsapp.com/EVdOAcdCyRlBQKfA0PkK9O?s=cl&p=a&iam=2";

export function Brand() {
  return <Link to="/nexa-cloud" className="brand"><img src={iconAsset.url} alt="" /><span>TOKENS <em>PRO</em></span></Link>;
}

export function BackButton() {
  return <><LanguageToggle /><Button asChild className="gateway-button"><Link to="/nexa-cloud"><ArrowLeft size={15} />Voltar ao site</Link></Button></>;
}

export function PagesFooter({ top = false }: { top?: boolean }) {
  return <footer className="legal-footer"><div className="wide legal-footer-inner">
    <Brand />
    <p>© 2026 TOKENS PRO. Todos os direitos reservados.</p>
    <nav aria-label="Rodapé"><Link to="/termos">Termos</Link><Link to="/reembolso">Reembolso</Link><Link to="/status">Status</Link><Link to="/docs">Docs</Link>{top && <a href="#topo">Voltar ao topo</a>}</nav>
  </div></footer>;
}

/** Layout das páginas legais (Termos e Reembolso), igual ao Nexa Cloud. */
export function LegalPage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="gateway-home legal-page">
    <header className="site-header legal-header"><div className="wide header-inner"><Brand /><nav aria-label="Navegação principal"><BackButton /></nav></div></header>
    <main className="wide">
      <div className="legal-heading"><p className="eyebrow"><ShieldCheck size={15} />TOKENS PRO · INFORMAÇÕES LEGAIS</p><h1>{title}</h1><p>{description}</p></div>
      <div className="legal-layout">
        <aside className="legal-sidebar"><p className="legal-sidebar-label">INFORMAÇÕES LEGAIS</p><nav aria-label="Informações legais" className="legal-nav">
          <Link to="/reembolso"><Wallet />Reembolso</Link>
          <Link to="/termos"><FileText />Termos de uso</Link>
        </nav><div className="legal-support"><a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer">Fale com a equipe <ArrowUpRight size={15} /></a></div></aside>
        <div className="legal-content">{children}</div>
      </div>
    </main>
    <PagesFooter />
  </div>;
}

/** Envolve cada página no escopo de estilos do Tokens Pro. */
export function NexaScope({ children }: { children: ReactNode }) {
  return <div className="nexa-scope min-h-screen"><LanguageProvider>{children}</LanguageProvider></div>;
}

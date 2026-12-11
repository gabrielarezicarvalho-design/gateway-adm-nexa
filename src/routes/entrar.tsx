import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LanguageProvider } from "@/nexa-cloud/lib/i18n";
import { ClientLogin } from "@/nexa-cloud/client/ClientLogin";
import { useClientUser } from "@/nexa-cloud/client/useClientUser";
import "@/nexa-cloud/nexa-cloud.css";
import "@/nexa-cloud/nexa-client.css";

export const Route = createFileRoute("/entrar")({
  head: () => ({ meta: [
    { title: "Entrar ou criar conta — Tokens Pro" },
    { name: "description", content: "Entre com Google ou e-mail e acompanhe suas chaves Tokens Pro." },
    { property: "og:title", content: "Entrar ou criar conta — Tokens Pro" },
    { property: "og:description", content: "Acesse suas chaves e consumo com sua conta Tokens Pro." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Entrar,
});

function Entrar() {
  const { user, ready } = useClientUser();
  return <div className="nexa-scope min-h-screen"><LanguageProvider>
    {!ready ? <div className="client-page client-loading" role="status">Carregando…</div>
      : user ? <div className="client-page client-loading"><h1>Você já está conectado.</h1><Button asChild className="client-primary"><Link to="/minha-chave">Abrir meu painel</Link></Button></div>
      : <ClientLogin />}
  </LanguageProvider></div>;
}

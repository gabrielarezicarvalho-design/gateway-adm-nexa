import { createFileRoute } from "@tanstack/react-router";
import { LanguageProvider } from "@/nexa-cloud/lib/i18n";
import { ClientLogin } from "@/nexa-cloud/client/ClientLogin";
import { ClientDashboard } from "@/nexa-cloud/client/ClientDashboard";
import { useClientUser } from "@/nexa-cloud/client/useClientUser";
import "@/nexa-cloud/nexa-cloud.css";
import "@/nexa-cloud/nexa-client.css";

export const Route = createFileRoute("/minha-chave")({
  head: () => ({ meta: [
    { title: "Meu painel — Tokens Pro" },
    { name: "description", content: "Acompanhe suas chaves Tokens Pro, tokens consumidos e modelos liberados." },
    { property: "og:title", content: "Meu painel — Tokens Pro" },
    { property: "og:description", content: "Suas chaves, planos e consumo de API em um só lugar." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "robots", content: "noindex" },
  ] }),
  component: MinhaChave,
});

function MinhaChave() {
  const { user, ready } = useClientUser();
  return <div className="nexa-scope min-h-screen"><LanguageProvider>
    {!ready ? <div className="client-page client-loading" role="status">Carregando sua conta…</div>
      : user ? <ClientDashboard user={user} /> : <ClientLogin />}
  </LanguageProvider></div>;
}

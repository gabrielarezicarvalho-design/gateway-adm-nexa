import { createFileRoute } from "@tanstack/react-router";
import { LanguageProvider } from "@/nexa-cloud/lib/i18n";
import { NexaCloudHome } from "@/nexa-cloud/NexaCloudHome";
import "@/nexa-cloud/nexa-cloud.css";

export const Route = createFileRoute("/tokens-pro")({
  head: () => ({
    meta: [
      { title: "Tokens Pro — Gateway de IA para seu projeto" },
      { name: "description", content: "Claude Code para editar seus projetos do Lovable direto do computador. Planos por tokens e ilimitados." },
      { property: "og:title", content: "Tokens Pro — Gateway de IA para seu projeto" },
      { property: "og:description", content: "Escolha o plano, pague no PIX e receba sua chave para usar o Claude Code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TokensProPage,
});

function TokensProPage() {
  return (
    <div className="nexa-scope min-h-screen">
      <LanguageProvider>
        <NexaCloudHome />
      </LanguageProvider>
    </div>
  );
}

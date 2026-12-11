import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ClientAccessCard } from "@/components/gateway/ClientAccessCard";
import { HomePanelButton } from "@/components/gateway/HomePanelButton";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tokens Gateway — Painel de controle" },
      { name: "description", content: "Gerencie chaves de API, IPs, conexões e modelos do seu gateway." },
      { property: "og:title", content: "Tokens Gateway — Painel de controle" },
      { property: "og:description", content: "Gerencie chaves de API, IPs, conexões e modelos do seu gateway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="grid-bg flex min-h-screen flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">● gateway online</p>
      <h1 className="mt-4 font-display text-5xl font-bold tracking-tight md:text-7xl">
        Tokens<span className="text-primary">/</span>Gateway
      </h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        Chaves, acessos, IPs, conexões e modelos. Tudo em um terminal.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <HomePanelButton />
        <Button asChild size="lg" variant="outline" className="font-mono">
          <Link to="/planos">&gt; planos</Link>
        </Button>
        <Button asChild size="lg" variant="outline" className="font-mono">
          <Link to="/tokens-pro">&gt; tokens pro</Link>
        </Button>
      </div>
      <ClientAccessCard />
    </main>
  );
}

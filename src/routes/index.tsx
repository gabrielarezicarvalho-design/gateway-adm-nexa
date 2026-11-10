import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kronos Gateway — Painel de controle" },
      { name: "description", content: "Gerencie chaves de API, IPs, conexões e modelos do seu gateway." },
      { property: "og:title", content: "Kronos Gateway — Painel de controle" },
      { property: "og:description", content: "Gerencie chaves de API, IPs, conexões e modelos do seu gateway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="grid-bg flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">● gateway online</p>
      <h1 className="mt-4 font-display text-5xl font-bold tracking-tight md:text-7xl">
        Kronos<span className="text-primary">/</span>Gateway
      </h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        Chaves, acessos, IPs, conexões e modelos. Tudo em um terminal.
      </p>
      <Button asChild size="lg" className="mt-8 font-mono">
        <Link to="/painel">&gt; abrir painel</Link>
      </Button>
    </main>
  );
}

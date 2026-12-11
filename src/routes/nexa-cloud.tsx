import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Code2, Hexagon, MessageSquare, Monitor, ShieldCheck, Sparkles, Terminal, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import workspace from "@/assets/nexa-workspace.jpg";
import { Benefits, Eyebrow, Faq, Setup, Steps } from "@/components/nexa-cloud/NexaCloudSections";
import { NC_WHATSAPP } from "@/components/nexa-cloud/content";

export const Route = createFileRoute("/nexa-cloud")({
  head: () => ({
    meta: [
      { title: "Nexa Cloud — Gateway de IA para seu projeto" },
      { name: "description", content: "Claude Code para editar seus projetos do Lovable direto do computador. Planos por tokens e mensais." },
      { property: "og:title", content: "Nexa Cloud — Gateway de IA para seu projeto" },
      { property: "og:description", content: "Escolha o plano, pague no PIX e receba sua chave para usar o Claude Code." },
    ],
  }),
  component: NexaCloudPage,
});

function NexaCloudPage() {
  return (
    <div className="grid-bg min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display font-bold">
            <Hexagon className="size-6 text-primary" aria-hidden="true" />NEXA <span className="text-primary">CLOUD</span>
          </Link>
          <Button asChild size="sm" className="font-mono"><Link to="/planos">VER PLANOS</Link></Button>
        </div>
      </header>
      <main>
        <section className="relative overflow-hidden">
          <img src={workspace} alt="Estação de trabalho para desenvolver projetos" width={1920} height={1024} className="absolute inset-0 size-full object-cover opacity-20" />
          <div className="absolute inset-0 bg-linear-to-b from-background/40 via-background/70 to-background" />
          <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6 md:py-32">
            <Eyebrow>Seu próximo passo passa aqui.</Eyebrow>
            <h1 className="mt-4 font-display text-5xl font-bold tracking-tight md:text-7xl">NEXA CLOUD<span className="block text-primary">Gateway de IA.</span></h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">Seu código. Suas ideias. Uma conexão que você controla. Claude Code e OpenCode, com a sua chave.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="font-mono"><Link to="/planos">Escolher meu plano <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="font-mono"><Link to="/"><User />Já tenho chave</Link></Button>
            </div>
            <div className="mt-6 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><ShieldCheck className="size-4 text-primary" />Acesso individual</span>
              <span className="flex items-center gap-1"><Sparkles className="size-4 text-primary" />Entrega após o PIX</span>
            </div>
          </div>
        </section>
        <div className="border-y bg-card/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-4 py-5 font-mono text-sm text-muted-foreground">
            <span>Uma conexão. O seu ambiente de trabalho.</span>
            {[{ i: Sparkles, l: "Claude" }, { i: Terminal, l: "Claude Code" }, { i: Code2, l: "OpenCode" }, { i: Monitor, l: "VS Code" }].map(({ i: I, l }) => (
              <span key={l} className="flex items-center gap-2 text-foreground"><I className="size-4 text-primary" />{l}</span>
            ))}
          </div>
        </div>
        <Benefits />
        <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
          <Eyebrow>Um plano para cada próximo passo.</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">Qual é o tamanho da sua<br /><span className="text-primary">próxima ideia?</span></h2>
          <p className="mt-3 text-muted-foreground">Pacotes de tokens, planos mensais, GPT e combo.</p>
          <Button asChild size="lg" className="mt-6 font-mono"><Link to="/planos">Ver todos os planos <ArrowRight /></Link></Button>
        </section>
        <Setup />
        <Steps />
        <Faq contact={NC_WHATSAPP} />
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="rounded-3xl border border-primary/30 bg-card p-10 text-center md:p-16">
            <Eyebrow>A ideia é sua. A conexão é Nexa.</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">O próximo projeto é seu.<br /><span className="text-primary">A conexão é NEXA CLOUD.</span></h2>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="font-mono"><Link to="/planos">Escolher meu plano <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="font-mono"><a href={NC_WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageSquare />Falar no WhatsApp</a></Button>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        <p>Não somos a Anthropic, nem parceiros, revendedores oficiais ou patrocinados por ela.</p>
        <p className="mt-2">© 2026 NEXA CLOUD. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}

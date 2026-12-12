import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlansCatalog } from "@/components/gateway/PlansCatalog";
import { PLANS_CONTACT_URL } from "@/lib/plans";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos — Tokens Gateway" },
      { name: "description", content: "Planos por tokens, mensais, GPT e combo para Claude Code e OpenCode." },
      { property: "og:title", content: "Planos — Tokens Gateway" },
      { property: "og:description", content: "Planos por tokens, mensais, GPT e combo para Claude Code e OpenCode." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlansPage,
});

function PlansPage() {
  return (
    <main className="grid-bg min-h-screen px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Button asChild variant="ghost" size="sm" className="font-mono">
          <Link to="/"><ArrowLeft /> início</Link>
        </Button>
        <header className="mt-6 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">Um plano para cada próximo passo.</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight md:text-6xl">
            Qual o tamanho<br />
            da sua <span className="text-primary">próxima ideia?</span>
          </h1>
          <p className="mt-3 text-muted-foreground">Escolha seu acesso. Cada plano inclui os modelos indicados no seu card.</p>
        </header>
        <PlansCatalog />
        <p className="mx-auto mt-8 max-w-3xl text-center text-xs text-muted-foreground">
          Planos mensais Claude, GPT e Combo: 30 dias a partir da emissão da chave, com a franquia de tokens indicada em cada plano a cada ciclo de 24 horas. Se a franquia acabar antes, a renovação espera o fim do ciclo. Se sobrar saldo, ele continua disponível sem acúmulo e renova assim que acabar.
        </p>
        <p className="mt-4 text-center text-sm">
          Quer testar antes? <a href={PLANS_CONTACT_URL} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">Fale com a equipe</a>
        </p>
      </div>
    </main>
  );
}


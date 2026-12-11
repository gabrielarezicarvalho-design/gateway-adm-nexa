import { useState } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NC_BENEFITS, NC_COMMANDS, NC_FAQS, NC_STEPS } from "./content";

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary">{children}</p>;
}

export function Benefits() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <Eyebrow>Por que Nexa Cloud</Eyebrow>
      <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">Tudo o que você precisa,<br /><span className="text-primary">em uma conexão.</span></h2>
      <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {NC_BENEFITS.map((b) => (
          <article key={b.title} className="rounded-2xl border bg-card/70 p-6 backdrop-blur-sm transition-colors hover:border-primary/50">
            <Check className="size-5 text-primary" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold">{b.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{b.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Steps() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <Eyebrow>O caminho é mais simples.</Eyebrow>
      <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">Começar pode<br />ser simples assim.</h2>
      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {NC_STEPS.map((s, i) => (
          <article key={s.title} className="rounded-2xl border bg-card p-6">
            <strong className="font-mono text-3xl text-primary">0{i + 1}</strong>
            <h3 className="mt-3 font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function CommandLine({ cmd, index }: { cmd: string; index: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard indisponível */ }
  };
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border bg-background/80 px-3 py-2">
      <span className="font-mono text-xs text-primary">Cmd {index + 1}</span>
      <code className="truncate font-mono text-sm">{cmd}</code>
      <Button size="icon" variant="ghost" onClick={copy} aria-label={`Copiar comando ${index + 1}`}>
        {copied ? <Check className="text-primary" /> : <Copy />}
      </Button>
    </div>
  );
}

export function Setup() {
  const [os, setOs] = useState<"win" | "unix">("win");
  return (
    <section id="configuracao" className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
      <Eyebrow>Da sua chave ao seu projeto.</Eyebrow>
      <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">Seu próximo projeto<br /><span className="text-primary">começa com uma conexão.</span></h2>
      <div className="mx-auto mt-8 flex w-fit gap-1 rounded-full border bg-card p-1" role="tablist" aria-label="Sistema operacional">
        {([["win", "Windows (PowerShell)"], ["unix", "macOS / Linux"]] as const).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={os === id} onClick={() => setOs(id)}
            className={cn("rounded-full px-4 py-2 font-mono text-sm transition-colors", os === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            {label}
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-2 rounded-2xl border bg-card p-4 text-left">
        <p className="text-sm text-muted-foreground">Na pasta do projeto, execute um comando por vez:</p>
        {NC_COMMANDS[os].map((c, i) => <CommandLine key={c} cmd={c} index={i} />)}
        <p className="pt-2 text-sm text-muted-foreground">Dentro do Claude Code, rode <b className="text-foreground">/model</b> e escolha o modelo do seu plano.</p>
      </div>
    </section>
  );
}

export function Faq({ contact }: { contact: string }) {
  return (
    <section id="faq" className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
      <div>
        <Eyebrow>Antes de começar.</Eyebrow>
        <h2 className="mt-3 font-display text-3xl font-bold md:text-5xl">Ainda ficou<br />alguma dúvida?</h2>
        <a href={contact} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-primary underline-offset-4 hover:underline">Fale com a gente →</a>
      </div>
      <div className="divide-y rounded-2xl border bg-card">
        {NC_FAQS.map(([q, a]) => (
          <details key={q} className="group px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {q}<Plus className="size-4 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden="true" />
            </summary>
            <p className="mt-3 text-sm text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

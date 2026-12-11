import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Code2, Copy, Monitor, Send, Terminal, TerminalSquare } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { SETUP_TARGETS, setupScript, setupSteps, setupTutorial, type SetupTarget } from "@/lib/client-setup";
import { combosQuery } from "./CombosSection";

const ICONS: Record<SetupTarget, LucideIcon> = { bash: Terminal, vscode: Code2, cmd: TerminalSquare, powershell: Monitor };

export function ClientConfig() {
  const { data: combos = [] } = useQuery(combosQuery);
  const models = [...new Set(combos.filter((c) => c.enabled).map((c) => c.name))];
  const [selection, setSelection] = useState("");
  const model = models.includes(selection) ? selection : models[0] ?? "";
  const [target, setTarget] = useState<SetupTarget>("bash");
  const script = setupScript(target, GATEWAY_BASE_URL, model);
  const current = SETUP_TARGETS.find((t) => t.id === target);

  async function copy(text: string, msg = "Copiado") {
    try { await navigator.clipboard.writeText(text); toast.success(msg); }
    catch { toast.error("Não foi possível copiar."); }
  }

  return (
    <section className="min-w-0 space-y-6">
      <header className="space-y-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-primary">Tutoriais</p>
        <h3 className="font-display text-2xl font-semibold">Configuração dos clientes</h3>
        <p className="text-sm text-muted-foreground">Escolha onde o cliente vai usar, o combo, e copie o tutorial pronto para enviar.</p>
      </header>

      <div className="grid gap-3 md:grid-cols-2">
        {[{ label: "Base URL · Claude Code", url: GATEWAY_BASE_URL }, { label: "Base URL · OpenAI", url: OPENAI_BASE_URL }].map(({ label, url }) => (
          <div key={label} className="flex min-w-0 items-center gap-3 rounded-lg border bg-card p-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
              <p className="truncate font-mono text-sm">{url}</p>
            </div>
            <Button size="icon" variant="ghost" className="shrink-0" aria-label={`Copiar ${label}`} onClick={() => copy(url)}><Copy /></Button>
          </div>
        ))}
      </div>

      <div role="tablist" aria-label="Onde configurar" className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {SETUP_TARGETS.map((t) => {
          const Icon = ICONS[t.id];
          const active = target === t.id;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={active} onClick={() => setTarget(t.id)}
              className={cn("flex min-w-0 items-center gap-2 rounded-lg border p-2 text-left text-xs sm:gap-3 sm:p-3 sm:text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                active ? "border-primary bg-primary/10 text-foreground" : "bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground")}>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-md", active ? "bg-primary text-primary-foreground" : "bg-muted")}><Icon className="size-4" /></span>
              <span className="min-w-0 truncate font-medium">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="min-w-0 overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b p-4">
          <Select value={model} onValueChange={setSelection} disabled={!models.length}>
            <SelectTrigger aria-label="Modelo do cliente" className="w-full min-w-0 md:w-64"><SelectValue placeholder="Nenhum combo disponível" /></SelectTrigger>
            <SelectContent>{models.map((id) => <SelectItem key={id} value={id}>{id}</SelectItem>)}</SelectContent>
          </Select>
          <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:flex-wrap md:ml-auto md:w-auto">
            <Button variant="outline" disabled={!model} onClick={() => copy(script)}><Copy /> Copiar comandos</Button>
            <Button disabled={!model} onClick={() => copy(setupTutorial(target, GATEWAY_BASE_URL, model), "Tutorial copiado para enviar ao cliente")}><Send /> Copiar tutorial</Button>
          </div>
        </div>
        {model ? (
          <div className="grid gap-6 p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <ol className="space-y-3">
              {setupSteps(target).map((s, i) => (
                <li key={s} className="flex gap-3 text-sm">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 font-mono text-xs text-primary">{i + 1}</span>
                  <span className="min-w-0 break-words pt-0.5">{s}</span>
                </li>
              ))}
            </ol>
            <div className="min-w-0 overflow-hidden rounded-lg border bg-background">
              <div className="flex items-center gap-1.5 border-b px-3 py-2">
                <span className="size-2.5 rounded-full bg-muted-foreground/40" /><span className="size-2.5 rounded-full bg-muted-foreground/40" /><span className="size-2.5 rounded-full bg-primary" />
                <span className="ml-2 truncate font-mono text-[11px] text-muted-foreground">{current?.label}</span>
              </div>
              {target === "vscode" ? (
                <pre className="max-w-full overflow-x-auto p-4 font-mono text-xs leading-relaxed text-primary">{script}</pre>
              ) : (
                <ol className="divide-y">
                  {script.split("\n").map((line, i) => (
                    <li key={line} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Cmd {i + 1}</span>
                      <code className="overflow-x-auto whitespace-pre font-mono text-xs text-primary">{line}</code>
                      <Button size="icon" variant="ghost" className="size-7 shrink-0" aria-label={`Copiar comando ${i + 1}`} onClick={() => copy(line, `Comando ${i + 1} copiado`)}><Copy className="size-3.5" /></Button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        ) : <p className="p-6 text-center text-sm text-muted-foreground">Ative um combo para gerar o tutorial.</p>}
      </div>
      <p className="text-xs text-muted-foreground">Claude Desktop: a conversa nativa não aceita base URL e chave personalizadas.</p>
    </section>
  );
}

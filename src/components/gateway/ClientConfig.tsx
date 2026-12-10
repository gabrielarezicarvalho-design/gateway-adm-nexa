import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { SETUP_TARGETS, setupScript, setupSteps, setupTutorial, type SetupTarget } from "@/lib/client-setup";
import { combosQuery } from "./CombosSection";

export function ClientConfig() {
  const { data: combos = [] } = useQuery(combosQuery);
  const models = [...new Set(combos.filter((c) => c.enabled).map((c) => c.name))];
  const [selection, setSelection] = useState("");
  const model = models.includes(selection) ? selection : models[0] ?? "";
  const [target, setTarget] = useState<SetupTarget>("bash");
  const script = setupScript(target, GATEWAY_BASE_URL, model);

  async function copy(text: string, msg = "Copiado") {
    try { await navigator.clipboard.writeText(text); toast.success(msg); }
    catch { toast.error("Não foi possível copiar."); }
  }

  return (
    <div className="min-w-0 space-y-4 border-y py-4">
      <h3 className="font-display font-semibold">Configuração dos clientes</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {[{ label: "Base URL · Claude Code", url: GATEWAY_BASE_URL }, { label: "Base URL · OpenAI", url: OPENAI_BASE_URL }].map(({ label, url }) => (
          <div key={label} className="min-w-0 space-y-1">
            <Label>{label}</Label>
            <div className="flex min-w-0 gap-2">
              <Input readOnly value={url} aria-label={label} className="min-w-0 font-mono text-xs" />
              <Button size="icon" variant="outline" aria-label={`Copiar ${label}`} onClick={() => copy(url)}><Copy /></Button>
            </div>
          </div>
        ))}
      </div>
      <div role="tablist" aria-label="Onde configurar" className="flex flex-wrap gap-2">
        {SETUP_TARGETS.map((t) => (
          <Button key={t.id} role="tab" aria-selected={target === t.id} size="sm"
            variant={target === t.id ? "default" : "outline"} onClick={() => setTarget(t.id)}
            className={cn("min-w-0")}>{t.label}</Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Select value={model} onValueChange={setSelection} disabled={!models.length}>
          <SelectTrigger aria-label="Modelo do cliente" className="w-full min-w-0 md:w-64"><SelectValue placeholder="Nenhum combo disponível" /></SelectTrigger>
          <SelectContent>{models.map((id) => <SelectItem key={id} value={id}>{id}</SelectItem>)}</SelectContent>
        </Select>
        <Button variant="outline" disabled={!model} onClick={() => copy(script)}><Copy /> Copiar comandos</Button>
        <Button disabled={!model} onClick={() => copy(setupTutorial(target, GATEWAY_BASE_URL, model), "Tutorial copiado para enviar ao cliente")}><Send /> Copiar tutorial para o cliente</Button>
      </div>
      {model && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {setupSteps(target).map((s) => <li key={s}>{s}</li>)}
          </ol>
          <pre className="max-w-full overflow-x-auto bg-muted p-3 font-mono text-xs">{script}</pre>
        </>
      )}
      <p className="text-xs text-muted-foreground">Claude Desktop: a conversa nativa não aceita base URL e chave personalizadas.</p>
    </div>
  );
}

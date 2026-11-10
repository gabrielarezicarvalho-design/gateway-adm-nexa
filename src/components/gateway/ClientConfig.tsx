import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { connectionsQuery } from "./ConnectionsSection";

export function ClientConfig() {
  const { data: connections = [] } = useQuery(connectionsQuery);
  const models = [...new Set(connections.filter((c) => c.enabled).flatMap((c) => c.models))];
  const [selection, setSelection] = useState("");
  const model = models.includes(selection) ? selection : models[0] ?? "";
  const [mode, setMode] = useState("claude");
  const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  const command = mode === "claude"
    ? `export ANTHROPIC_BASE_URL=${quote(GATEWAY_BASE_URL)}\nread -rs -p 'Chave Tokens: ' ANTHROPIC_AUTH_TOKEN; echo\nexport ANTHROPIC_AUTH_TOKEN\nunset ANTHROPIC_API_KEY\nexport ANTHROPIC_DEFAULT_OPUS_MODEL=${quote(model)}\nexport ANTHROPIC_DEFAULT_SONNET_MODEL=${quote(model)}\nexport ANTHROPIC_DEFAULT_HAIKU_MODEL=${quote(model)}\nclaude --model ${quote(model)}`
    : `read -rs -p 'Chave Tokens: ' TOKENS_API_KEY; echo\ncurl ${quote(`${OPENAI_BASE_URL}/chat/completions`)} \\\n  -H "Authorization: Bearer $TOKENS_API_KEY" \\\n  -H 'Content-Type: application/json' \\\n  -d ${quote(JSON.stringify({ model, messages: [{ role: "user", content: "Olá!" }], stream: false }))}\nunset TOKENS_API_KEY`;
  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); toast.success("Copiado"); }
    catch { toast.error("Não foi possível copiar."); }
  }
  return (
    <div className="min-w-0 space-y-3 border-y py-4">
      <h3 className="font-display font-semibold">Acesso dos clientes</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {[{ label: "Base URL · Claude Code", url: GATEWAY_BASE_URL }, { label: "Base URL · OpenAI", url: OPENAI_BASE_URL }].map(({ label, url }) => (
          <div key={label} className="min-w-0 space-y-1">
            <Label>{label}</Label>
            <div className="flex min-w-0 gap-2">
              <Input readOnly value={url} aria-label={label} className="min-w-0 font-mono text-xs" />
              <Button size="icon" variant="outline" aria-label={`Copiar ${label}`} title={`Copiar ${label}`} onClick={() => copy(url)}><Copy /></Button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Select value={mode} onValueChange={setMode}><SelectTrigger aria-label="Cliente" className="w-48"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="claude">Claude Code · Bash</SelectItem><SelectItem value="curl">Terminal · Bash / curl</SelectItem></SelectContent></Select>
        <Select value={model} onValueChange={setSelection} disabled={!models.length}><SelectTrigger aria-label="Modelo do cliente" className="w-full min-w-0 md:w-64"><SelectValue placeholder="Nenhum modelo disponível" /></SelectTrigger><SelectContent>{models.map((id) => <SelectItem key={id} value={id}>{id}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" disabled={!model} onClick={() => copy(command)}><Copy /> Copiar configuração</Button>
      </div>
      {model && <pre className="max-w-full overflow-x-auto bg-muted p-3 font-mono text-xs">{command}</pre>}
      <p className="text-xs text-muted-foreground">Claude Code: compatibilidade pendente no provedor; a resposta atual não segue os eventos Anthropic. Claude Desktop: a conversa nativa não aceita base URL e chave personalizadas.</p>
    </div>
  );
}
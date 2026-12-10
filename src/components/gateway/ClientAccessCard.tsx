import { useState } from "react";
import { Terminal, Zap } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClientBalancePanel, ClientModelsPanel } from "./ClientConsultationPanels";
import { ClientDocumentationPanel } from "./ClientDocumentationPanel";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";

import { keyBalanceSchema, type KeyBalance } from "@/lib/key-balance";
import { filterClientModels, selectClientModel } from "@/lib/client-models";

type Mode = "claude" | "codex";
type Language = "Python" | "Node.js" | ".env" | "cURL";

function example(mode: Mode, language: Language, model: string) {
  const base = mode === "claude" ? GATEWAY_BASE_URL : OPENAI_BASE_URL;
  const endpoint = `${OPENAI_BASE_URL}/${mode === "claude" ? "messages" : "chat/completions"}`;
  const body = JSON.stringify({ model, max_tokens: 256, messages: [{ role: "user", content: "Olá!" }] }, null, 2);
  if (language === ".env") return mode === "claude"
    ? `ANTHROPIC_BASE_URL=${base}\nANTHROPIC_API_KEY=SUA_CHAVE_API\nANTHROPIC_MODEL=${model}`
    : `OPENAI_BASE_URL=${base}\nOPENAI_API_KEY=SUA_CHAVE_API\nOPENAI_MODEL=${model}`;
  if (language === "cURL") return `curl '${endpoint}' \\\n  -H 'Authorization: Bearer SUA_CHAVE_API' \\\n  -H 'Content-Type: application/json' \\\n  --data '${body}'`;
  if (language === "Node.js") return `const response = await fetch("${endpoint}", {\n  method: "POST",\n  headers: {\n    "Authorization": "Bearer " + process.env.API_KEY,\n    "Content-Type": "application/json"\n  },\n  body: JSON.stringify(${body})\n});\nconsole.log(await response.json());`;
  return mode === "claude"
    ? `import os\nfrom anthropic import Anthropic\n\nclient = Anthropic(\n    api_key=os.environ["API_KEY"],\n    base_url="${base}"\n)\nresponse = client.messages.create(\n    model="${model}",\n    max_tokens=256,\n    messages=[{"role": "user", "content": "Olá!"}]\n)\nprint(response.content)`
    : `import os\nfrom openai import OpenAI\n\nclient = OpenAI(\n    api_key=os.environ["API_KEY"],\n    base_url="${base}"\n)\nresponse = client.chat.completions.create(\n    model="${model}",\n    messages=[{"role": "user", "content": "Olá!"}]\n)\nprint(response.choices[0].message.content)`;
}

export function ClientAccessCard() {
  const [balance, setBalance] = useState<KeyBalance | null>(null);
  const [mode, setMode] = useState<Mode>("claude");
  const [key, setKey] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState("");
  const [language, setLanguage] = useState<Language>("Python");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const [result, setResult] = useState("");
  const [copied, setCopied] = useState("");
  const applicationModels = filterClientModels(models, mode);
  const applicationModel = selectClientModel(applicationModels, model);

  async function copy(text: string, id: string) {
    try { await navigator.clipboard.writeText(text); setCopied(id); }
    catch { setError("Não foi possível copiar. Selecione o texto e copie manualmente."); }
  }

  async function consult() {
    setBusy(true); setError(""); setVerified(false); setResult("");
    setModels([]); setModel(""); setBalance(null);
    try {
      const response = await fetch("/api/public/v1/models", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (!response.ok) throw new Error("Não foi possível consultar a chave. Confira se ela está ativa e tem permissão para listar combos.");
      const data: unknown = await response.json();
      const items = typeof data === "object" && data !== null && "data" in data && Array.isArray(data.data) ? data.data : [];
      const names = items.flatMap((item: unknown) => typeof item === "object" && item !== null && "id" in item && typeof item.id === "string" ? [item.id] : []);
      const balanceResponse = await fetch("/api/public/v1/usage", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (!balanceResponse.ok) throw new Error("Não foi possível consultar o saldo desta chave. Tente novamente.");
      setBalance(keyBalanceSchema.parse(await balanceResponse.json()));
      setModels(names); setModel(names[0] ?? ""); setVerified(true);
    } catch (e) { setError(e instanceof Error ? e.message : "A consulta falhou. Tente novamente."); }
    finally { setBusy(false); }
  }

  async function test() {
    if (!verified || !applicationModel) return;
    setBusy(true); setError(""); setResult("");
    try {
      const response = await fetch(`/api/public/v1/${mode === "claude" ? "messages" : "chat/completions"}`, {
        method: "POST", headers: { Authorization: `Bearer ${key.trim()}`, "Content-Type": "application/json", "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: applicationModel, max_tokens: 32, stream: false, messages: [{ role: "user", content: "Responda apenas: conexão funcionando." }] }),
      });
      if (!response.ok) throw new Error(`O teste não foi concluído (HTTP ${response.status}). Tente novamente ou entre em contato com a administração.`);
      await response.json(); setResult("O combo respondeu. Conexão funcionando.");
      const refreshed = await fetch("/api/public/v1/usage", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (refreshed.ok) setBalance(keyBalanceSchema.parse(await refreshed.json()));
    } catch (e) { setError(e instanceof Error ? e.message : "O teste falhou. Tente novamente."); }
    finally { setBusy(false); }
  }

  const code = example(mode, language, applicationModel || "NOME_DO_COMBO");
  const label = mode === "claude" ? "Claude Code" : "Codex";
  return (
    <section aria-label="Acesso dos clientes" className="client-access mt-10 w-full max-w-[560px] text-left">
      <Tabs value={mode} onValueChange={(value) => { setMode(value === "codex" ? "codex" : "claude"); setResult(""); setCopied(""); }}>
        <TabsList aria-label="Aplicativo" className="mb-3 grid h-12 w-full grid-cols-2 border border-border bg-card p-1">
          <TabsTrigger value="codex" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Terminal className="size-4" />Codex</TabsTrigger>
          <TabsTrigger value="claude" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Zap className="size-4" />Claude Code</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="client-reference-card">
        <Tabs defaultValue="key">
          <TabsList aria-label="Consulta dos clientes" className="client-reference-tabs">
            <TabsTrigger value="key">Consultar saldo</TabsTrigger>
            <TabsTrigger value="models">Modelos e consumo</TabsTrigger>
            <TabsTrigger value="docs">Documentação</TabsTrigger>
          </TabsList>
          <TabsContent value="key" className="client-panel client-reference-panel">
            <ClientBalancePanel label={label} apiKey={key} busy={busy} balance={balance} onConsult={() => void consult()} onKeyChange={(value) => { setKey(value); setBalance(null); setVerified(false); setModels([]); setModel(""); setError(""); setResult(""); }} />
          </TabsContent>
          <TabsContent value="models" className="client-panel client-reference-panel">
            <ClientModelsPanel label={label} models={applicationModels} verified={verified} />
          </TabsContent>
          <TabsContent value="docs" className="client-panel client-reference-panel">
            <ClientDocumentationPanel label={label} mode={mode} models={applicationModels} model={applicationModel} onModelChange={setModel} language={language} onLanguageChange={setLanguage} code={code} copied={copied} onCopy={(text, id) => void copy(text, id)} busy={busy} verified={verified} onTest={() => void test()} result={result} />
          </TabsContent>
        </Tabs>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <p className="client-reference-footer">Desenvolvido por Tokens Gateway</p>
      </div>
    </section>
  );
}

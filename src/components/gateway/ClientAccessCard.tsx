import { useState } from "react";
import { Check, ChevronDown, Copy, KeyRound, LoaderCircle, Terminal, Zap, Lightbulb, Link2, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";

import { keyBalanceSchema, type KeyBalance } from "@/lib/key-balance";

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
  const [tips, setTips] = useState(false);
  const [endpoints, setEndpoints] = useState(false);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState("");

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
    if (!verified || !model) return;
    setBusy(true); setError(""); setResult("");
    try {
      const response = await fetch(`/api/public/v1/${mode === "claude" ? "messages" : "chat/completions"}`, {
        method: "POST", headers: { Authorization: `Bearer ${key.trim()}`, "Content-Type": "application/json", "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: 32, stream: false, messages: [{ role: "user", content: "Responda apenas: conexão funcionando." }] }),
      });
      if (!response.ok) throw new Error(`O teste não foi concluído (HTTP ${response.status}). Tente novamente ou entre em contato com a administração.`);
      await response.json(); setResult("O combo respondeu. Conexão funcionando.");
      const refreshed = await fetch("/api/public/v1/usage", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (refreshed.ok) setBalance(keyBalanceSchema.parse(await refreshed.json()));
    } catch (e) { setError(e instanceof Error ? e.message : "O teste falhou. Tente novamente."); }
    finally { setBusy(false); }
  }

  const code = example(mode, language, model || "NOME_DO_COMBO");
  const label = mode === "claude" ? "Claude Code" : "Codex";
  return (
    <section aria-label="Acesso dos clientes" className="mt-10 w-full max-w-xl text-left">
      <Tabs value={mode} onValueChange={(value) => { setMode(value === "codex" ? "codex" : "claude"); setResult(""); }}>
        <TabsList aria-label="Aplicativo" className="mb-3 grid h-12 w-full grid-cols-2 border border-border bg-card p-1">
          <TabsTrigger value="codex" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Terminal className="size-4" />Codex</TabsTrigger>
          <TabsTrigger value="claude" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Zap className="size-4" />Claude Code</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="terminal-card p-5 sm:p-8">
        <Tabs defaultValue="key">
          <TabsList aria-label="Consulta dos clientes" className="grid h-auto min-h-12 w-full grid-cols-3 border border-border">
            <TabsTrigger value="key" className="min-w-0 whitespace-normal px-1 py-2 text-[11px] sm:text-sm">Consultar saldo</TabsTrigger>
            <TabsTrigger value="models" className="min-w-0 whitespace-normal px-1 py-2 text-[11px] sm:text-sm">Combos e consumo</TabsTrigger>
            <TabsTrigger value="docs" className="min-w-0 whitespace-normal px-1 py-2 text-[11px] sm:text-sm">Documentação</TabsTrigger>
          </TabsList>
          <TabsContent value="key" className="client-panel pt-5">
            <h2 className="text-center text-2xl font-semibold">Saldo do {label}</h2>
            <p className="mt-2 text-center text-sm text-muted-foreground">Veja quantos tokens ainda restam na sua chave.</p>
            <form className="mt-5 space-y-3" onSubmit={(event) => { event.preventDefault(); void consult(); }}>
              <label htmlFor="client-api-key" className="sr-only">Chave API do cliente</label>
              <Input id="client-api-key" disabled={busy} type="password" autoComplete="off" spellCheck={false} placeholder="Cole sua chave API sk-nx-…" value={key} onChange={(event) => { setKey(event.target.value); setBalance(null); setVerified(false); setModels([]); setModel(""); setError(""); setResult(""); }} className="h-12 bg-background" />
              <Button type="submit" disabled={busy || !key.trim()} className="h-11 w-full">{busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />} {busy ? "Consultando…" : "Consultar saldo"}</Button>
            </form>
            {balance && <div role="status" className="client-panel mt-6 border-t border-border pt-5">
              <p className="text-center text-xs uppercase tracking-widest text-muted-foreground">Tokens restantes</p>
              <p className="mt-2 text-center font-mono text-4xl font-semibold text-primary">{balance.remaining_tokens === null ? "Sem limite" : balance.remaining_tokens.toLocaleString("pt-BR")}</p>
              <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-sm">
                {[["Status", balance.remaining_tokens === 0 ? "Saldo esgotado" : "Ativa"], ["Consultado às", new Date(balance.checked_at).toLocaleTimeString("pt-BR")], ["Tokens do plano", balance.token_limit === null ? "Sem limite" : balance.token_limit.toLocaleString("pt-BR")], ["Tokens consumidos", balance.total_tokens.toLocaleString("pt-BR")], ["Respostas contabilizadas", balance.messages_count.toLocaleString("pt-BR")], ["Expira em", balance.expires_at ? new Date(balance.expires_at).toLocaleDateString("pt-BR") : "Sem expiração"], ["Entrada / saída", `${balance.input_tokens.toLocaleString("pt-BR")} / ${balance.output_tokens.toLocaleString("pt-BR")}`], ["Combos disponíveis", String(models.length)]].map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-xs text-muted-foreground">{name}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}
              </dl>
              <p className="mt-5 text-xs text-muted-foreground">Consumo registrado a partir das novas respostas com tokens informados pelo fornecedor. Para recarregar, fale com a administração.</p>
            </div>}
          </TabsContent>
          <TabsContent value="models" className="client-panel space-y-4 pt-5">
            <h2 className="text-2xl font-semibold">Combos do {label}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Escolha o combo pela tarefa. Se um modelo falhar ou demorar para começar a responder, o próximo da lista será tentado.</p>
            <p className="border-l-2 border-primary bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">Consumo real:</strong> o saldo desconta os tokens informados pelo fornecedor. A contagem de entrada e saída aparece na consulta da sua chave.</p>
            <div className="flex items-center justify-between text-sm"><h3 className="font-medium">Combos disponíveis</h3><span className="text-xs text-muted-foreground">● Catálogo</span></div>
            {verified ? models.length ? <ul className="divide-y divide-border overflow-hidden rounded-md border border-border bg-muted/30">{models.map((name) => <li key={name} className="flex min-w-0 items-center justify-between gap-3 px-4 py-4"><div className="min-w-0"><p className="break-all font-mono text-sm font-semibold">{name}</p><p className="mt-1 text-xs text-muted-foreground">Disponível na sua chave</p></div><Zap className="size-4 shrink-0 text-primary" /></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum combo disponível para esta chave.</p> : <p className="border-y border-border py-5 text-sm text-muted-foreground">Consulte sua chave para carregar o catálogo autorizado.</p>}
            <Button variant="outline" className="h-auto w-full justify-between gap-3 whitespace-normal py-4 text-left" aria-expanded={tips} onClick={() => setTips(!tips)}><Lightbulb className="size-5 text-primary" /><span className="flex-1"><span className="block font-semibold">Como economizar saldo</span><span className="block text-xs font-normal text-muted-foreground">Dicas para seus tokens renderem mais</span></span><span className="text-xs">{tips ? "Ocultar" : "Ver dicas"}</span><ChevronDown className={`transition-transform ${tips ? "rotate-180" : ""}`} /></Button>
            {tips && <ol className="client-panel list-decimal space-y-4 pl-5 text-sm leading-relaxed text-muted-foreground"><li><strong className="text-foreground">Mantenha o contexto enxuto.</strong> Inicie uma nova conversa ao mudar de assunto.</li><li><strong className="text-foreground">Envie apenas o necessário.</strong> Inclua somente os arquivos e trechos relevantes.</li><li><strong className="text-foreground">Limite respostas e tentativas.</strong> Peça respostas objetivas e corrija o erro antes de tentar novamente.</li></ol>}
          </TabsContent>
          <TabsContent value="docs" className="client-panel space-y-4 pt-5">
            <h2 className="text-2xl font-semibold">API {label}</h2>
            <p className="text-sm text-muted-foreground">Escolha o combo, copie o guia e cole na sua IA.</p>
            <div className="space-y-3 border-y border-border py-5">
              <h3 className="font-semibold">Guia para sua IA</h3><p className="text-xs text-muted-foreground">Endereços, combo selecionado e exemplo de conexão.</p>
              <Select value={model} onValueChange={setModel} disabled={!models.length}><SelectTrigger aria-label="Combo para os exemplos" className="h-12 bg-background"><SelectValue placeholder="Consulte sua chave para escolher um combo" /></SelectTrigger><SelectContent>{models.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
              <Button className="h-11 w-full whitespace-normal" onClick={() => void copy(`API ${label}\nBase URL: ${mode === "claude" ? GATEWAY_BASE_URL : OPENAI_BASE_URL}\nCombo: ${model || "NOME_DO_COMBO"}\nUse sua própria chave API.\n\n${code}`, "guide")}>{copied === "guide" ? <Check /> : <Copy />}{copied === "guide" ? "Documentação copiada" : `Copiar documentação do ${label}`}</Button>
            </div>
            <Button variant="outline" className="h-auto w-full justify-between gap-3 whitespace-normal py-4 text-left" aria-expanded={endpoints} onClick={() => setEndpoints(!endpoints)}><Link2 className="text-primary" /><span className="flex-1"><span className="block font-semibold">Endereços de conexão</span><span className="block text-xs font-normal text-muted-foreground">URLs, exemplos por linguagem e arquivo .env</span></span><span className="text-xs">{endpoints ? "Ocultar" : "Ver endpoints"}</span><ChevronDown className={`transition-transform ${endpoints ? "rotate-180" : ""}`} /></Button>
            {endpoints && <div className="client-panel space-y-4 border-b border-border pb-4">
              {[["Claude / Anthropic", GATEWAY_BASE_URL], ["OpenAI", OPENAI_BASE_URL]].map(([name, url]) => <div key={name} className="min-w-0"><p className="text-xs text-muted-foreground">{name}</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-xs text-primary">{url}</code><Button size="icon" variant="ghost" aria-label={`Copiar endereço ${name}`} onClick={() => void copy(url ?? "", name ?? "")}>{copied === name ? <Check /> : <Copy />}</Button></div></div>)}
              <Tabs value={language} onValueChange={(value) => { if (value === "Python" || value === "Node.js" || value === ".env" || value === "cURL") setLanguage(value); }}><TabsList className="grid w-full grid-cols-4">{(["Python", "Node.js", ".env", "cURL"] as const).map((name) => <TabsTrigger key={name} value={name} className="px-1 text-xs">{name}</TabsTrigger>)}</TabsList></Tabs>
              <div className="relative"><Button variant="ghost" size="icon" className="absolute right-1 top-1" aria-label="Copiar código" onClick={() => void copy(code, "code")}>{copied === "code" ? <Check /> : <Copy />}</Button><pre className="max-h-64 overflow-auto rounded-md border border-border bg-background p-4 pr-12 text-xs leading-relaxed"><code>{code}</code></pre></div>
            </div>}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-y border-border py-4 sm:flex sm:flex-wrap"><Activity className="size-5 text-primary" /><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Testar minha chave</h3><p className="mt-1 text-xs text-muted-foreground">Usa a chave da aba Consultar saldo.</p></div><Button variant="outline" disabled={busy || !verified || !model} onClick={() => void test()}>{busy ? <LoaderCircle className="animate-spin" /> : null}{busy ? "Testando…" : "Testar API"}</Button><Button variant="link" className="h-auto px-0 text-xs" aria-expanded={help} onClick={() => setHelp(!help)}>Para que serve?</Button></div>
            {help && <p className="client-panel text-sm text-muted-foreground">Envia uma mensagem real ao combo selecionado. Esse teste consome tokens do seu saldo.</p>}
            {result && <p role="status" className="text-sm text-primary">{result}</p>}
          </TabsContent>
        </Tabs>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tokens / Gateway</p>
      </div>
    </section>
  );
}
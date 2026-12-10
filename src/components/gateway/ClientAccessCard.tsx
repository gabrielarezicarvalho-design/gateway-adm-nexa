import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, Copy, KeyRound, LoaderCircle, Terminal, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";

type Mode = "claude" | "codex";
type Language = "Python" | "Node.js" | ".env" | "cURL";

function example(mode: Mode, language: Language, model: string) {
  const base = mode === "claude" ? GATEWAY_BASE_URL : OPENAI_BASE_URL;
  const endpoint = `${OPENAI_BASE_URL}/${mode === "claude" ? "messages" : "chat/completions"}`;
  const body = JSON.stringify({ model, max_tokens: 256, messages: [{ role: "user", content: "Olá!" }] }, null, 2);
  if (language === ".env") return mode === "claude"
    ? `ANTHROPIC_BASE_URL=${base}\nANTHROPIC_API_KEY=SUA_CHAVE_API\nANTHROPIC_MODEL=${model}`
    : `OPENAI_BASE_URL=${base}\nOPENAI_API_KEY=SUA_CHAVE_API\nOPENAI_MODEL=${model}`;
  if (language === "cURL") return `curl '${endpoint}' \\\n+  -H 'Authorization: Bearer SUA_CHAVE_API' \\\n+  -H 'Content-Type: application/json' \\\n+  --data '${body}'`;
  if (language === "Node.js") return `const response = await fetch("${endpoint}", {\n  method: "POST",\n  headers: {\n    "Authorization": "Bearer " + process.env.API_KEY,\n    "Content-Type": "application/json"\n  },\n  body: JSON.stringify(${body})\n});\nconsole.log(await response.json());`;
  return mode === "claude"
    ? `import os\nfrom anthropic import Anthropic\n\nclient = Anthropic(\n    api_key=os.environ["API_KEY"],\n    base_url="${base}"\n)\nresponse = client.messages.create(\n    model="${model}",\n    max_tokens=256,\n    messages=[{"role": "user", "content": "Olá!"}]\n)\nprint(response.content)`
    : `import os\nfrom openai import OpenAI\n\nclient = OpenAI(\n    api_key=os.environ["API_KEY"],\n    base_url="${base}"\n)\nresponse = client.chat.completions.create(\n    model="${model}",\n    messages=[{"role": "user", "content": "Olá!"}]\n)\nprint(response.choices[0].message.content)`;
}

export function ClientAccessCard() {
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
    setModels([]); setModel("");
    try {
      const response = await fetch("/api/public/v1/models", { headers: { Authorization: `Bearer ${key.trim()}` } });
      if (!response.ok) throw new Error("Não foi possível consultar a chave. Confira se ela está ativa e tem permissão para listar combos.");
      const data: unknown = await response.json();
      const items = typeof data === "object" && data !== null && "data" in data && Array.isArray(data.data) ? data.data : [];
      const names = items.flatMap((item: unknown) => typeof item === "object" && item !== null && "id" in item && typeof item.id === "string" ? [item.id] : []);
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
      if (!response.ok) throw new Error(`O teste não foi concluído (HTTP ${response.status}). Confira o combo e a conexão no painel.`);
      await response.json(); setResult("O combo respondeu. Conexão funcionando.");
    } catch (e) { setError(e instanceof Error ? e.message : "O teste falhou. Tente novamente."); }
    finally { setBusy(false); }
  }

  const code = example(mode, language, model || "NOME_DO_COMBO");
  const label = mode === "claude" ? "Claude Code" : "Codex";
  return (
    <section aria-label="Acesso dos clientes" className="mt-10 w-full max-w-lg text-left">
      <Tabs value={mode} onValueChange={(value) => { setMode(value === "codex" ? "codex" : "claude"); setResult(""); }}>
        <TabsList aria-label="Aplicativo" className="mb-3 grid h-12 w-full grid-cols-2 border border-border bg-card p-1">
          <TabsTrigger value="codex" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Terminal className="size-4" />Codex</TabsTrigger>
          <TabsTrigger value="claude" className="h-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Zap className="size-4" />Claude Code</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="terminal-card p-4 sm:p-6">
        <Tabs defaultValue="key">
          <TabsList aria-label="Consulta dos clientes" className="grid h-auto min-h-10 w-full grid-cols-3">
            <TabsTrigger value="key" className="px-1 py-2 text-xs">Consultar chave</TabsTrigger>
            <TabsTrigger value="models" className="px-1 py-2 text-xs">Combos e consumo</TabsTrigger>
            <TabsTrigger value="docs" className="px-1 py-2 text-xs">Documentação</TabsTrigger>
          </TabsList>
          <TabsContent value="key" className="client-panel pt-5">
            <h2 className="text-center text-2xl font-semibold">Sua chave do {label}</h2>
            <p className="mt-2 text-center text-sm text-muted-foreground">Consulte o acesso e os combos disponíveis.</p>
            <form className="mt-5 space-y-3" onSubmit={(event) => { event.preventDefault(); void consult(); }}>
              <label htmlFor="client-api-key" className="sr-only">Chave API do cliente</label>
              <Input id="client-api-key" type="password" autoComplete="off" spellCheck={false} placeholder="Cole sua chave API sk-nx-…" value={key} onChange={(event) => { setKey(event.target.value); setVerified(false); setModels([]); setModel(""); setError(""); setResult(""); }} className="h-12 bg-background" />
              <Button type="submit" disabled={busy || !key.trim()} className="h-11 w-full">{busy ? <LoaderCircle className="animate-spin" /> : <KeyRound />} {busy ? "Consultando…" : "Consultar chave"}</Button>
            </form>
            {verified && <div role="status" className="mt-5 border-t border-border pt-4"><p className="flex items-center gap-2 text-primary"><Check className="size-4" />Chave ativa</p><p className="mt-2 text-sm text-muted-foreground">{models.length} combo(s) disponível(is) para esta chave.</p></div>}
          </TabsContent>
          <TabsContent value="models" className="client-panel space-y-4 pt-5">
            <h2 className="text-center text-2xl font-semibold">Combos e consumo</h2>
            {verified ? models.length ? <ul className="divide-y divide-border">{models.map((name) => <li key={name} className="flex min-w-0 items-center gap-2 py-3 text-sm"><Zap className="size-4 shrink-0 text-primary" /><span className="break-all font-mono">{name}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhum combo disponível para esta chave.</p> : <p className="text-center text-sm text-muted-foreground">Consulte sua chave para carregar os combos.</p>}
            <div className="border-t border-border pt-4"><h3 className="font-medium">Tokens consumidos</h3><p className="mt-2 text-sm text-muted-foreground">O consumo real da sua conta está no painel. Saldo por chave não está disponível.</p><Button variant="link" asChild className="px-0"><Link to="/painel">Ver consumo no painel</Link></Button></div>
            <Button variant="ghost" className="h-auto w-full justify-between whitespace-normal border-t border-border py-3 text-left" aria-expanded={tips} onClick={() => setTips(!tips)}>Como economizar tokens<ChevronDown className={`transition-transform ${tips ? "rotate-180" : ""}`} /></Button>
            {tips && <ol className="client-panel list-decimal space-y-3 pl-5 text-sm text-muted-foreground"><li>Inicie uma nova conversa ao mudar de assunto.</li><li>Envie apenas os arquivos e trechos relevantes.</li><li>Peça respostas objetivas e evite repetir tentativas sem corrigir o erro.</li></ol>}
          </TabsContent>
          <TabsContent value="docs" className="client-panel space-y-4 pt-5">
            <h2 className="text-center text-2xl font-semibold">API {label}</h2>
            <Select value={model} onValueChange={setModel} disabled={!models.length}><SelectTrigger aria-label="Combo para os exemplos"><SelectValue placeholder="Consulte sua chave para escolher um combo" /></SelectTrigger><SelectContent>{models.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select>
            <Button variant="outline" className="w-full" onClick={() => void copy(code, "guide")}>{copied === "guide" ? <Check /> : <Copy />}{copied === "guide" ? "Documentação copiada" : "Copiar documentação"}</Button>
            <Button variant="ghost" className="w-full justify-between" aria-expanded={endpoints} onClick={() => setEndpoints(!endpoints)}>Endereços de conexão<ChevronDown className={`transition-transform ${endpoints ? "rotate-180" : ""}`} /></Button>
            {endpoints && <div className="client-panel space-y-3">{[["Claude / Anthropic", GATEWAY_BASE_URL], ["OpenAI", OPENAI_BASE_URL]].map(([name, url]) => <div key={name} className="min-w-0"><p className="text-xs text-muted-foreground">{name}</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-xs text-primary">{url}</code><Button size="icon" variant="ghost" aria-label={`Copiar endereço ${name}`} onClick={() => void copy(url ?? "", name ?? "")}>{copied === name ? <Check /> : <Copy />}</Button></div></div>)}</div>}
            <Tabs value={language} onValueChange={(value) => { if (value === "Python" || value === "Node.js" || value === ".env" || value === "cURL") setLanguage(value); }}><TabsList className="grid w-full grid-cols-4">{(["Python", "Node.js", ".env", "cURL"] as const).map((name) => <TabsTrigger key={name} value={name} className="px-1 text-xs">{name}</TabsTrigger>)}</TabsList></Tabs>
            <div className="relative"><Button variant="ghost" size="icon" className="absolute right-1 top-1" aria-label="Copiar código" onClick={() => void copy(code, "code")}>{copied === "code" ? <Check /> : <Copy />}</Button><pre className="max-h-64 overflow-auto rounded-md border border-border bg-background p-4 pr-12 text-xs leading-relaxed"><code>{code}</code></pre></div>
            <Button variant="link" className="h-auto px-0 text-xs" aria-expanded={help} onClick={() => setHelp(!help)}>Para que serve o teste?</Button>
            {help && <p className="client-panel text-sm text-muted-foreground">Envia uma mensagem real ao combo selecionado. Esse teste consome tokens.</p>}
            <Button disabled={busy || !verified || !model} onClick={() => void test()} className="w-full">{busy ? <LoaderCircle className="animate-spin" /> : <Zap />}{busy ? "Testando…" : "Testar API"}</Button>
            {result && <p role="status" className="text-sm text-primary">{result}</p>}
          </TabsContent>
        </Tabs>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Tokens / Gateway</p>
      </div>
    </section>
  );
}
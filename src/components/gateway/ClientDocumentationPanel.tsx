import { useState } from "react";
import { Activity, Check, ChevronDown, Copy, Info, Link2, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { cn } from "@/lib/utils";

export interface ClientDocumentationPanelProps {
  label: string;
  mode: "claude" | "codex";
  models: string[];
  model: string;
  onModelChange: (value: string) => void;
  language: "Python" | "Node.js" | ".env" | "cURL";
  onLanguageChange: (value: "Python" | "Node.js" | ".env" | "cURL") => void;
  code: string;
  copied: string;
  onCopy: (text: string, id: string) => void;
  busy: boolean;
  verified: boolean;
  onTest: () => void;
  result: string;
}

export function ClientDocumentationPanel({ label, mode, models, model, onModelChange, language, onLanguageChange, code, copied, onCopy, busy, verified, onTest, result }: ClientDocumentationPanelProps) {
  const [endpoints, setEndpoints] = useState(false);
  const [help, setHelp] = useState(false);
  return <>
    <h2 className="client-section-title">API {label}</h2>
    <p className="client-section-description">Escolha o modelo, copie o guia e cole na sua IA.</p>
    <div className="client-guide-box">
      <h3 className="font-semibold">Guia para sua IA</h3><p className="text-[13px] text-muted-foreground">Já inclui URLs, modelos e regras de consumo.</p>
      <div className="client-model-select"><span>Modelo</span><Select value={model} onValueChange={onModelChange} disabled={!models.length}><SelectTrigger aria-label="Combo para os exemplos"><SelectValue placeholder="Consulte sua chave para escolher" /></SelectTrigger><SelectContent>{models.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent></Select></div>
      <Button className="client-copy-guide" onClick={() => onCopy(`API ${label}\nBase URL: ${mode === "claude" ? GATEWAY_BASE_URL : OPENAI_BASE_URL}\nCombo: ${model || "NOME_DO_COMBO"}\nUse sua própria chave API. O consumo usa os tokens reais informados pelo fornecedor.\n\n${code}`, "guide")}>{copied === "guide" ? <Check /> : <Copy />}{copied === "guide" ? "Documentação copiada" : `Copiar documentação do ${label}`}</Button>
    </div>
    <Button variant="outline" className="client-expand-row client-endpoints-row" aria-expanded={endpoints} onClick={() => setEndpoints(!endpoints)}><span className="client-feature-icon"><Link2 /></span><span className="client-feature-text"><strong>Endpoints de conexão <span className="client-protocol-badge">{mode === "claude" ? "Anthropic" : "OpenAI"}</span></strong><span>URLs, exemplos por linguagem e arquivo .env</span></span><span className="client-small-action">{endpoints ? "Ocultar" : "Ver endpoints"}<ChevronDown className={cn("transition-transform", endpoints && "rotate-180")} /></span></Button>
    {endpoints && <div className="client-panel client-endpoint-details">
      {[["Claude / Anthropic", GATEWAY_BASE_URL], ["OpenAI", OPENAI_BASE_URL]].map(([name, url]) => <div key={name} className="min-w-0"><p className="text-xs text-muted-foreground">{name}</p><div className="flex items-center gap-2"><code className="min-w-0 flex-1 break-all text-xs text-primary">{url}</code><Button size="icon" variant="ghost" aria-label={`Copiar endereço ${name}`} onClick={() => onCopy(url ?? "", name ?? "")}>{copied === name ? <Check /> : <Copy />}</Button></div></div>)}
      <Tabs value={language} onValueChange={(value) => { if (value === "Python" || value === "Node.js" || value === ".env" || value === "cURL") onLanguageChange(value); }}><TabsList className="grid w-full grid-cols-4">{(["Python", "Node.js", ".env", "cURL"] as const).map((name) => <TabsTrigger key={name} value={name} className="px-1 text-xs">{name}</TabsTrigger>)}</TabsList></Tabs>
      <div className="relative"><Button variant="ghost" size="icon" className="absolute right-1 top-1" aria-label="Copiar código" onClick={() => onCopy(code, "code")}>{copied === "code" ? <Check /> : <Copy />}</Button><pre className="max-h-64 overflow-auto rounded-xl border border-border bg-card p-4 pr-12 text-xs leading-relaxed"><code>{code}</code></pre></div>
    </div>}
    <div className="client-test-row"><span className="client-test-icon"><Activity /></span><div className="min-w-0"><div className="client-test-heading"><h3>Testar minha chave</h3><Button variant="outline" className="client-help-button" aria-expanded={help} onClick={() => setHelp(!help)}><Info />Para que serve?</Button></div><p>Usa a chave da aba Consultar saldo.</p></div><Button variant="outline" disabled={busy || !verified || !model} onClick={onTest}>{busy && <LoaderCircle className="animate-spin" />}{busy ? "Testando…" : "Testar API"}</Button></div>
    {help && <p className="client-panel mt-3 text-sm text-muted-foreground">Envia uma mensagem real ao combo selecionado. Esse teste consome tokens do seu saldo.</p>}
    {result && <p role="status" className="mt-3 text-sm text-primary">{result}</p>}
  </>;
}

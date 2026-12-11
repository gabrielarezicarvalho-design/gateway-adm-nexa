import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, Check, Copy, KeyRound, PlugZap, Rocket, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GATEWAY_BASE_URL, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { KEY_PLACEHOLDER, SETUP_TARGETS, setupScript, setupSteps, type SetupTarget } from "@/lib/client-setup";
import type { ClientKey } from "@/lib/client-dashboard";
import { keyModels } from "./catalog";
import { useCopy } from "./ClientPanels";
import { ModelLogo } from "./ModelLogo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface ClientConfigurationPanelProps { keys: ClientKey[] }

function CommandText({ line }: { line: string }) {
  const parts = line.split(KEY_PLACEHOLDER);
  return <>{parts.flatMap((part, index) => index === 0 ? [part] : [<mark className="client-setup-key" key={`key-${index}`}>{KEY_PLACEHOLDER}</mark>, part])}</>;
}

export function ClientConfigurationPanel({ keys }: ClientConfigurationPanelProps) {
  const [keyId, setKeyId] = useState("");
  const key = keys.find((item) => item.id === keyId) ?? keys.find((item) => item.status === "active") ?? keys[0];
  const models = keyModels(key);
  const activeCount = keys.filter((item) => item.status === "active").length;
  const [shell, setShell] = useState<SetupTarget>("powershell");
  const [modelId, setModelId] = useState("");
  const model = models.includes(modelId) ? modelId : models[0];
  const { copied, copy } = useCopy();
  const script = model ? setupScript(shell, GATEWAY_BASE_URL, model) : "";
  const endpoints = [
    { id: "anthropic", title: "Claude Code", tag: "Anthropic", icon: Terminal, text: "Claude Code e ferramentas compatíveis com Anthropic Messages.", url: GATEWAY_BASE_URL },
    { id: "openai", title: "OpenCode / Codex", tag: "OpenAI", icon: PlugZap, text: "OpenCode, Codex, Cursor, Cline e clientes compatíveis com OpenAI.", url: OPENAI_BASE_URL },
  ];
  return <section className="client-section"><div className="client-section-heading"><div><h2>Acesso à API</h2><p>Claude Code / OpenCode / Codex / VS Code</p></div><PlugZap /></div><div className="client-api">
    <div className="client-api-status"><span className={cn("client-api-dot", activeCount > 0 && "is-on")} /><strong>{activeCount ? "Disponível" : "Aguardando plano ativo"}</strong><span>{activeCount} {activeCount === 1 ? "chave ativa" : "chaves ativas"}</span><span className="client-api-status-note">Anthropic Messages · OpenAI Chat Completions · Responses</span></div>
    <div className="client-api-endpoints">{endpoints.map((endpoint) => <article key={endpoint.id}><header><span className="client-api-icon"><endpoint.icon size={18} /></span><div><h3>{endpoint.title}</h3><p>{endpoint.text}</p></div><span className="client-api-tag">{endpoint.tag}</span></header><div className="client-api-url"><small>BASE URL</small><code title={endpoint.url}>{endpoint.url}</code><Button variant="outline" size="sm" aria-label={`Copiar URL ${endpoint.title}`} onClick={() => void copy(endpoint.url, endpoint.id)}>{copied === endpoint.id ? <Check /> : <Copy />}{copied === endpoint.id ? "Copiada" : "Copiar"}</Button></div></article>)}</div>
    <ol className="client-api-steps">{[{ id: "key", icon: KeyRound, title: "Tenha sua chave", text: "Use a credencial entregue após a compra." }, { id: "terminal", icon: Terminal, title: "Configure o terminal", text: "Execute um comando por vez." }, { id: "model", icon: Rocket, title: "Escolha o modelo", text: "Use /model dentro do Claude Code." }].map((step, index) => <li key={step.id}><span>{index + 1}</span><div><step.icon size={15} /><strong>{step.title}</strong><small>{step.text}</small></div></li>)}</ol>
    {keys.length > 1 && <label className="client-model-choice">Chave<select aria-label="Chave da configuração" value={key?.id ?? ""} onChange={(e) => { setKeyId(e.target.value); setModelId(""); }}>{keys.map((item) => <option key={item.id} value={item.id}>{item.planLabel} · {item.name}</option>)}</select></label>}
    <div className="client-model-choice">Modelo<Select value={model ?? ""} disabled={!models.length} onValueChange={setModelId}>
      <SelectTrigger aria-label="Modelo da configuração" className="client-model-select"><SelectValue placeholder="Nenhum modelo liberado" /></SelectTrigger>
      <SelectContent className="client-model-select-menu border-border bg-popover p-1 shadow-xl">{models.map((id) => <SelectItem key={id} value={id} className="cursor-pointer rounded-md py-2 font-mono text-[13px]"><span className="client-model-option"><ModelLogo id={id} /><span>{id}</span></span></SelectItem>)}</SelectContent>
    </Select></div>
    <div className="client-api-terminal"><div className="client-terminal-bar"><span className="client-terminal-dots" aria-hidden="true"><i /><i /><i /></span><div className="client-terminal-tabs" role="tablist" aria-label="Ambiente da configuração">{SETUP_TARGETS.map((target) => <Button key={target.id} variant="ghost" role="tab" aria-selected={shell === target.id} className={cn(shell === target.id && "is-active")} onClick={() => setShell(target.id)}>{target.label}</Button>)}</div></div>
      <ol className="client-setup-instructions">{setupSteps(shell).map((step, index) => <li key={step}><span>{index + 1}</span>{step}</li>)}</ol>
      {script ? shell === "vscode" ? <div className="client-setup-command is-file"><pre>{script}</pre><Button variant="outline" size="sm" onClick={() => void copy(script, "settings")}>{copied === "settings" ? <Check /> : <Copy />}Copiar settings.json</Button></div> : <div className="client-setup-commands"><div className="client-setup-commands-head"><span>Cole um comando por vez</span><Button className="client-terminal-copy" variant="ghost" size="sm" onClick={() => void copy(script, "all")}>{copied === "all" ? <Check /> : <Copy />}Copiar tudo</Button></div>{script.split("\n").map((line, index) => <div className="client-setup-command" key={line}><span className="client-setup-step">{index + 1}</span><span className="client-setup-prompt" aria-hidden="true">{shell === "cmd" ? "C:\\>" : shell === "powershell" ? "PS>" : "$"}</span><code><CommandText line={line} /></code><Button variant="ghost" size="icon-sm" aria-label={`Copiar comando ${index + 1}`} title={`Copiar comando ${index + 1}`} onClick={() => void copy(line, line)}>{copied === line ? <Check /> : <Copy />}</Button></div>)}</div> : <div className="client-empty">Os comandos estarão disponíveis quando sua chave tiver modelos liberados.</div>}
    </div><div className="client-api-footer"><span>{model ? <>Modelo selecionado: <code>{model}</code></> : "Nenhum modelo disponível."}</span><Button variant="link" size="sm" asChild><Link to="/docs"><BookOpen />Ver documentação completa</Link></Button></div>
  </div></section>;
}
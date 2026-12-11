import { Check, Copy, Eye, EyeOff, KeyRound, MonitorDown, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ClientKey } from "@/lib/client-dashboard";
import { GATEWAY_BASE_URL } from "@/lib/gateway-config";
import { brDate, format, STATUS_LABEL, useCopy } from "./ClientPanels";

export interface ClientKeysPanelProps { keys: ClientKey[] }

export function ClientKeysPanel({ keys }: ClientKeysPanelProps) {
  const { copied, copy } = useCopy();
  const [shownId, setShownId] = useState("");
  const active = keys.filter((key) => key.status === "active");
  const main = active[0] ?? keys[0];
  return <>
    <section className="client-section client-api-keys" aria-labelledby="api-keys-title">
      <div className="client-section-heading client-api-keys-heading"><div><h2 id="api-keys-title">Chaves de API</h2><p>Suas chaves e credenciais de conexão Tokens Pro.</p></div><Button className="client-primary" size="sm" onClick={() => document.getElementById("baixar-app-windows")?.scrollIntoView({ behavior: "smooth", block: "start" })}><MonitorDown />Aplicativo Windows</Button></div>
      <div className="client-api-keys-summary"><div className="client-api-key-count"><small>CHAVES ATIVAS</small><strong>{active.length}</strong><div className="client-api-key-count-line" /><p>{active.length === 1 ? "Uma chave disponível no seu plano." : `${active.length} chaves disponíveis nos seus planos.`}</p></div><div className="client-api-base"><small>URL BASE DA API</small><div className="client-api-credential"><code>{GATEWAY_BASE_URL}</code><Button variant="outline" size="sm" onClick={() => void copy(GATEWAY_BASE_URL, "base")}>{copied === "base" ? <Check /> : <Copy />}{copied === "base" ? "Copiada" : "Copiar"}</Button></div><p>Anthropic <code>/v1/messages</code> · OpenAI <code>/v1/chat/completions</code> · Codex <code>/v1/responses</code></p></div></div>
      <div className="client-api-key-cards">{keys.map((key) => <article key={key.id} className="client-api-key-card"><div className="client-api-key-title"><div><h3>{key.id === main?.id ? "Chave Principal (Padrão)" : key.planLabel}</h3><span className="client-api-key-state">{STATUS_LABEL[key.status]}</span></div>{key.id === main?.id && <span className="client-api-primary-badge">PRINCIPAL</span>}</div><div className="client-api-credential"><code>{shownId === key.id ? key.keyPrefix : `${key.keyPrefix}••••••••••••••••`}</code><Button variant="outline" size="sm" onClick={() => setShownId(shownId === key.id ? "" : key.id)}>{shownId === key.id ? <EyeOff /> : <Eye />}{shownId === key.id ? "Ocultar" : "Mostrar"}</Button><Button className="client-primary" size="sm" onClick={() => void copy(shownId === key.id ? key.keyPrefix : `${key.keyPrefix}••••••••••••••••`, key.id)}>{copied === key.id ? <Check /> : <Copy />}{copied === key.id ? "Copiada" : "Copiar"}</Button></div>{shownId === key.id && <p className="client-api-key-partial">Só o começo da chave é guardado por segurança. A chave completa foi entregue uma única vez e não pode ser recuperada aqui.</p>}<div className="client-api-key-dates"><span>CRIADA EM {brDate(key.createdAt)}</span><span>ÚLTIMO USO: {key.lastUsedAt ? brDate(key.lastUsedAt) : "NUNCA"}</span><span>VALIDADE: {key.expiresAt ? brDate(key.expiresAt) : "SEM VENCIMENTO"}</span></div><div className="client-api-key-details"><div><strong>{key.planLabel} · {key.name}</strong><p>{format(key.totalTokens)} tokens utilizados · {format(key.totalRequests)} requisições</p></div><KeyRound size={20} /></div></article>)}</div>
      {!keys.length && <div className="client-empty">Nenhuma chave ligada a este e-mail ainda.</div>}
      <div className="client-api-security-note"><ShieldCheck size={18} /><div><strong>Segurança das suas chaves</strong><p>As regras de IP, os limites e a validade continuam sendo aplicados. A chave completa é entregue uma única vez e não pode ser recuperada aqui. Mantenha a credencial recebida privada.</p></div></div>
    </section>
  </>;
}
import { useState } from "react";
import { ChevronDown, Eye, EyeOff, Lightbulb, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { KeyBalance } from "@/lib/key-balance";
import { keyPlanLabel } from "@/lib/key-plans";

export interface ClientBalancePanelProps {
  label: string;
  apiKey: string;
  busy: boolean;
  balance: KeyBalance | null;
  onConsult: () => void;
  onKeyChange: (value: string) => void;
}

export function ClientBalancePanel({ label, apiKey, busy, balance, onConsult, onKeyChange }: ClientBalancePanelProps) {
  const [visible, setVisible] = useState(false);
  const number = (value: number | null) => value === null ? "Sem limite" : value.toLocaleString("pt-BR");
  const carryover = !!(balance?.resets_at && Date.parse(balance.resets_at) <= Date.parse(balance.checked_at) && (balance.remaining_tokens ?? 0) > 0);
  const fields = balance ? [
    ...(balance.plan_code ? [["Plano", keyPlanLabel(balance.plan_code)]] : []),
    ["Status", balance.remaining_tokens === 0 ? "Saldo esgotado" : "Ativa"],
    ["Verificado", new Date(balance.checked_at).toLocaleTimeString("pt-BR")],
    [balance.balance_period === "daily" ? "Franquia por ciclo de 24 horas" : "Tokens do plano", number(balance.token_limit)],
    [balance.balance_period === "daily" ? "Consumidos no ciclo" : "Tokens consumidos", number(balance.balance_period === "daily" ? balance.daily_total_tokens ?? 0 : balance.total_tokens)],
    ...(balance.balance_period === "daily" ? [["Total acumulado", number(balance.total_tokens)], ["Renovação", carryover ? "Assim que o saldo restante acabar" : balance.resets_at ? new Date(balance.resets_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) + " · Brasília" : "—"]] : []),
    ["Mensagens enviadas", number(balance.messages_count)],
    ["Validade", balance.expires_at ? new Date(balance.expires_at).toLocaleDateString("pt-BR") : "Sem validade"],
    ["Último uso", balance.last_used_at ? new Date(balance.last_used_at).toLocaleString("pt-BR") : "—"],
  ] : [];
  return <>
    <h2 className="client-balance-title">Saldo do {label}</h2>
    <p className="client-balance-subtitle">Veja quantos tokens ainda restam na sua chave do {label}.</p>
    <form className="client-key-form" onSubmit={(event) => { event.preventDefault(); onConsult(); }}>
      <div className="client-key-input">
        <label htmlFor="client-api-key" className="sr-only">Chave API do cliente</label>
        <Input id="client-api-key" disabled={busy} type={visible ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Cole sua chave API sk-nx-…" value={apiKey} onChange={(event) => onKeyChange(event.target.value)} />
        <Button type="button" variant="outline" size="icon" aria-label={visible ? "Ocultar chave" : "Mostrar chave"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button>
      </div>
      <Button type="submit" disabled={busy || !apiKey.trim()} className="client-consult-button">{busy && <LoaderCircle className="animate-spin" />}{busy ? "Consultando…" : "Consultar saldo"}</Button>
    </form>
    {balance && <div role="status" className="client-panel client-balance-box">
      <p className="client-balance-caption">{balance.balance_period === "daily" ? "Tokens restantes no ciclo" : "Tokens restantes"}</p>
      <p className="client-balance-number">{number(balance.remaining_tokens)}</p>
      <dl className="client-balance-grid">{fields.map(([name, value]) => <div key={name} className={cn("client-balance-cell", name === "Último uso" && "col-span-2")}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </div>}
  </>;
}

export interface ClientModelsPanelProps { label: string; models: string[]; verified: boolean }
export function ClientModelsPanel({ label, models, verified }: ClientModelsPanelProps) {
  const [tips, setTips] = useState(false);
  return <>
    <h2 className="client-section-title">Modelos do {label}</h2>
    <p className="client-section-description">Todos os modelos disponíveis são combos da sua chave. Cada token informado pelo fornecedor conta no limite do seu plano. Escolha o modelo pela tarefa.</p>
    <div className="client-consumption-note"><strong>Consumo real:</strong> o saldo desconta a entrada e a saída informadas pelo fornecedor. Níveis de <strong>raciocínio</strong> mais altos podem gastar mais tokens antes de responder.</div>
    <div className="client-catalog-heading"><h3>Modelos {label}</h3><span><span className="client-catalog-dot" />{verified ? "Modelos da sua chave" : "Consulte sua chave"}</span></div>
    {verified ? models.length ? <ul className="client-model-list">{models.map((name) => <li key={name}><div className="min-w-0"><p className="break-all font-mono text-sm font-semibold">{name}</p><p className="text-[13px] text-muted-foreground">Disponível na sua chave</p></div><span className="client-model-badge" aria-label="Contagem de tokens sem multiplicador">x1</span></li>)}</ul> : <p className="client-empty">Nenhum combo disponível para esta chave.</p> : <p className="client-empty">Consulte sua chave para carregar o catálogo autorizado.</p>}
    <Button variant="outline" className="client-expand-row" aria-expanded={tips} onClick={() => setTips(!tips)}>
      <span className="client-feature-icon"><Lightbulb /></span><span className="client-feature-text"><strong>Como economizar saldo</strong><span>Dicas práticas para seus tokens renderem mais</span></span><span className="client-small-action">{tips ? "Ocultar" : "Ver dicas"}<ChevronDown className={cn("transition-transform", tips && "rotate-180")} /></span>
    </Button>
    {tips && <ol className="client-panel client-tips"><li><strong>Mantenha o contexto enxuto.</strong> Inicie uma nova conversa ao mudar de assunto.</li><li><strong>Envie apenas o necessário.</strong> Inclua somente os arquivos e trechos relevantes.</li><li><strong>Limite respostas e tentativas.</strong> Peça respostas objetivas e corrija o erro antes de tentar novamente.</li></ol>}
  </>;
}

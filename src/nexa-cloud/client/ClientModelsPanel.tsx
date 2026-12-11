import { useState } from "react";
import { ArrowRight, Check, Copy, Layers, Search, Sparkles, Terminal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { ClientKey } from "@/lib/client-dashboard";
import { keyModels, modelFamily, modelTitle } from "./catalog";
import { useCopy } from "./ClientPanels";
import { brl, modelPrice, usd } from "./model-prices";
import gptIcon from "../assets/gpt-icon.png.asset.json";
import claudeLogo from "../assets/claude-greeting-logo.svg";

export interface ClientModelsPanelProps { keys: ClientKey[] }

function ModelFacts({ id }: { id: string }) {
  const price = modelPrice(id);
  return <div className="client-models-facts">{([["ENTRADA", "entrada", price?.input], ["SAÍDA", "saída", price?.output]] as const).map(([label, side, value]) => <div key={label}><small>{label}</small><strong>{value == null ? "Incluso" : brl(value)}</strong><span>{value == null ? "Descontado do seu plano" : usd(value)}</span><span>por 1.000.000 tokens de {side}</span></div>)}</div>;
}

function ModelLogo({ id }: { id: string }) {
  const family = modelFamily(id);
  return <span className="client-models-symbol">{family === "gpt" ? <img src={gptIcon.url} alt="" className="is-gpt" /> : family === "claude" ? <img src={claudeLogo} alt="" /> : <Layers />}</span>;
}

export function ClientModelsPanel({ keys }: ClientModelsPanelProps) {
  const [keyId, setKeyId] = useState("");
  const [search, setSearch] = useState("");
  const [family, setFamily] = useState("all");
  const [sort, setSort] = useState("catalog");
  const [selected, setSelected] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const key = keys.find((item) => item.id === keyId) ?? keys.find((item) => item.status === "active") ?? keys[0];
  const available = keyModels(key);
  const filtered = available.filter((id) => (family === "all" || modelFamily(id) === family) && `${id} ${modelTitle(id)}`.toLowerCase().includes(search.toLowerCase()));
  const models = sort === "name" ? [...filtered].sort((a, b) => a.localeCompare(b)) : filtered;
  const featured = models[0];
  const detail = selected && available.includes(selected) ? selected : null;
  return <div className="client-models-page">
    <header className="client-models-heading"><div><span className="client-models-eyebrow"><Sparkles size={13} />Seu catálogo Tokens Pro</span><h2>Modelos do seu plano</h2><p>{key?.planLabel ?? "Sem plano ativo"} · modelos liberados para a chave selecionada.</p></div>{keys.length > 1 && <label className="client-models-key">Chave<select aria-label="Chave dos modelos" value={key?.id ?? ""} onChange={(e) => { setKeyId(e.target.value); setSelected(null); }}>{keys.map((item) => <option key={item.id} value={item.id}>{item.planLabel} · {item.name}</option>)}</select></label>}</header>
    {featured && <div className="client-models-showcase">
      <article className="client-models-featured"><span className="client-models-badge"><Sparkles size={13} />Em destaque no catálogo</span><div className="client-models-name"><ModelLogo id={featured} /><div><h3>{modelTitle(featured)}</h3><code>{featured}</code></div></div><ModelFacts id={featured} /><span className="client-models-unit">O primeiro do seu catálogo: incluso na chave selecionada, dentro dos limites do seu plano.</span><div className="client-models-actions"><Button className="client-primary" onClick={() => setSelected(featured)}>Ver modelo <ArrowRight /></Button><Button variant="outline" onClick={() => void copy(featured, featured)}>{copied === featured ? <Check /> : <Copy />}Copiar ID</Button></div></article>
      <div className="client-models-ranking"><div className="client-models-ranking-title"><Sparkles /><div><h3>Disponíveis no seu plano</h3><p>{models.length} modelos autorizados</p></div></div>{models.slice(0, 5).map((id, index) => <Button key={id} variant="ghost" className="client-models-rank-row" onClick={() => setSelected(id)}><span className="client-models-rank-number">{index + 1}</span><Layers /><span className="client-models-rank-title"><strong>{modelTitle(id)}</strong><small>{modelFamily(id) === "gpt" ? "GPT" : modelFamily(id) === "claude" ? "Claude" : "Combo"}</small></span><span className="client-models-rank-access">Incluso</span></Button>)}</div>
    </div>}
    <div className="client-models-controls"><label className="client-models-search"><Search size={17} /><Input aria-label="Buscar modelos" placeholder="Buscar por nome ou ID" value={search} onChange={(e) => setSearch(e.target.value)} />{search && <Button variant="ghost" size="icon-sm" aria-label="Limpar busca" onClick={() => setSearch("")}><X /></Button>}</label><select aria-label="Ordenar modelos" value={sort} onChange={(e) => setSort(e.target.value)}><option value="catalog">Destaques</option><option value="name">Nome: A–Z</option></select></div>
    <div className="client-models-filters" aria-label="Filtrar família">{[{ id: "all", label: "Todos" }, { id: "claude", label: "Claude" }, { id: "gpt", label: "GPT" }].map((item) => <Button key={item.id} variant="outline" className={cn(family === item.id && "is-active")} aria-pressed={family === item.id} onClick={() => { setFamily(item.id); setSelected(null); }}>{item.label}</Button>)}<span>{models.length} modelos</span></div>
    {detail && <section className="client-models-detail" aria-label="Detalhes do modelo"><div><span className="client-models-eyebrow">MODELO SELECIONADO</span><h3>{modelTitle(detail)}</h3><code>{detail}</code></div><div><code>/model {detail}</code><Button variant="outline" onClick={() => void copy(`/model ${detail}`, `cmd-${detail}`)}>{copied === `cmd-${detail}` ? <Check /> : <Terminal />}Copiar comando</Button><Button variant="ghost" size="icon-sm" aria-label="Fechar detalhes" onClick={() => setSelected(null)}><X /></Button></div></section>}
    <div className="client-models-grid">{models.map((id) => <article key={id} className="client-models-card"><div className="client-models-card-head"><div className="client-models-name"><ModelLogo id={id} /><div><h3>{modelTitle(id)}</h3><code>{id}</code></div></div><span className="client-models-ref">Referência / 1M</span></div><div className="client-models-tags"><span>{modelFamily(id) === "gpt" ? "GPT" : modelFamily(id) === "claude" ? "Claude" : "Combo"}</span><span>Incluso na chave</span></div><ModelFacts id={id} /><footer><Button variant="ghost" size="icon-sm" aria-label={`Copiar ID ${id}`} title="Copiar ID" onClick={() => void copy(id, id)}>{copied === id ? <Check /> : <Copy />}</Button><Button variant="link" size="sm" onClick={() => setSelected(id)}>Ver modelo <ArrowRight /></Button></footer></article>)}</div>
    {!models.length && <div className="client-empty">{available.length ? "Nenhum modelo encontrado." : "Nenhum modelo liberado para esta chave no momento."}</div>}
  </div>;
}
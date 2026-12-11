import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Layers, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { comboMembers, type ComboMember } from "@/lib/combos";
import { orderModelDisplay } from "@/lib/model-display-order";
import { connectionsQuery } from "./ConnectionsSection";
import { Empty } from "./KeysSection";

export const combosQuery = {
  queryKey: ["model-combos"],
  queryFn: async () => {
    const { data, error } = await supabase.from("model_combos").select("id, name, enabled, members, rotate, created_at").order("created_at");
    if (error) throw error;
    return data;
  },
};

export function CombosSection() {
  const qc = useQueryClient();
  const { data: combos = [] } = useQuery(combosQuery);
  const { data: conns = [] } = useQuery(connectionsQuery);
  const [name, setName] = useState("");
  const [members, setMembers] = useState<ComboMember[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const connName = (id: string) => conns.find((c) => c.id === id)?.name ?? "conexão removida";
  const refresh = () => qc.invalidateQueries({ queryKey: ["model-combos"] });

  const has = (connection_id: string, model: string) => members.some((m) => m.connection_id === connection_id && m.model === model);
  function toggle(connection_id: string, model: string) {
    if (has(connection_id, model)) setMembers(members.filter((m) => !(m.connection_id === connection_id && m.model === model)));
    else setMembers([...members, { connection_id, model }]);
  }
  function addAll(connection_id: string, models: string[]) {
    const fresh = models.filter((m) => !has(connection_id, m)).map((m) => ({ connection_id, model: m }));
    if (fresh.length) setMembers([...members, ...fresh]);
  }
  function move(list: ComboMember[], i: number, d: number) {
    const next = [...list];
    const [item] = next.splice(i, 1);
    if (!item) return next;
    next.splice(i + d, 0, item);
    return next;
  }
  async function save() {
    const clean = name.trim();
    if (!clean || members.length < 2) { toast.error("Dê um nome e escolha pelo menos 2 modelos."); return; }
    if (conns.some((c) => c.models.includes(clean))) { toast.error("Esse nome já é de um modelo. Use outro nome."); return; }
    const { error } = await supabase.from("model_combos").insert({ name: clean, members });
    if (error) { toast.error(error.code === "23505" ? "Já existe um combo com esse nome." : "Não foi possível criar o combo."); return; }
    setName(""); setMembers([]); refresh(); toast.success("Combo criado.");
  }
  async function update(id: string, patch: { enabled?: boolean; rotate?: boolean; members?: ComboMember[] }) {
    const { error } = await supabase.from("model_combos").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível salvar."); else refresh();
  }
  async function remove(id: string) {
    const { error } = await supabase.from("model_combos").delete().eq("id", id);
    if (error) toast.error("Não foi possível apagar."); else refresh();
  }

  const MemberList = ({ list, onChange }: { list: ComboMember[]; onChange: (l: ComboMember[]) => void }) => (
    <ol className="space-y-1">
      {list.map((m, i) => (
        <li key={`${m.connection_id}|${m.model}`} className="flex items-center gap-2 rounded bg-muted/40 px-2 py-1 font-mono text-xs">
          <span className="w-5 shrink-0 text-muted-foreground">{i + 1}.</span>
          <span className="min-w-0 flex-1 truncate">{m.model} <span className="text-muted-foreground">· {connName(m.connection_id)}</span></span>
          <Button size="icon" variant="ghost" className="size-9 shrink-0 sm:size-7" aria-label="Subir" disabled={i === 0} onClick={() => onChange(move(list, i, -1))}><ArrowUp /></Button>
          <Button size="icon" variant="ghost" className="size-9 shrink-0 sm:size-7" aria-label="Descer" disabled={i === list.length - 1} onClick={() => onChange(move(list, i, 1))}><ArrowDown /></Button>
          <Button size="icon" variant="ghost" className="size-9 shrink-0 sm:size-7" aria-label="Tirar do combo" onClick={() => onChange(list.filter((_, j) => j !== i))}><X /></Button>
        </li>
      ))}
    </ol>
  );

  const ModelPicker = ({ isOn, onToggle, onAll }: { isOn: (c: string, m: string) => boolean; onToggle: (c: string, m: string) => void; onAll: (c: string, models: string[]) => void }) => (
    <div className="space-y-3">
      {conns.filter((c) => c.models.length > 0).map((c) => (
        <div key={c.id} className="rounded border p-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="min-w-0 break-words text-xs font-medium">{c.name} <span className="text-muted-foreground">({c.models.length})</span></span>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onAll(c.id, c.models)}>Todos</Button>
          </div>
          <ul className="grid gap-1 sm:grid-cols-2">
            {orderModelDisplay(c.models, (model) => model).map((m) => {
              const on = isOn(c.id, m);
              return (
                <li key={m}>
                  <button type="button" onClick={() => onToggle(c.id, m)} aria-pressed={on}
                    className={`min-h-10 w-full truncate rounded px-2 py-2 text-left font-mono text-xs ${on ? "bg-primary/15 text-primary" : "bg-muted/40 text-muted-foreground"}`}>
                    {m}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Combos</h2>
        <p className="text-sm text-muted-foreground">Junte modelos de conexões diferentes. Se o 1º falhar, o próximo da lista responde automaticamente.</p>
      </div>
      <div className="terminal-card space-y-3 p-4">
        <Input placeholder="Nome do combo (ex.: claude-auto)" value={name} onChange={(e) => setName(e.target.value)} className="font-mono" />
        <ModelPicker isOn={has} onToggle={toggle} onAll={addAll} />
        <MemberList list={members} onChange={setMembers} />
        <Button onClick={save}><Layers /> Criar combo</Button>
      </div>
      {combos.length === 0 && <Empty text="Nenhum combo criado ainda." />}
      {orderModelDisplay(combos, (combo) => combo.name).map((c) => {
        const list = comboMembers(c.members);
        return (
          <div key={c.id} className="terminal-card space-y-3 p-4">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <span className="min-w-0 break-all font-mono font-medium">{c.name} <span className="text-xs text-muted-foreground">({list.length} modelos)</span></span>
              <div className="flex items-center gap-2">
                <Switch checked={c.enabled} onCheckedChange={(v) => update(c.id, { enabled: v })} aria-label="Ativar combo" />
                <Button size="icon" variant="ghost" aria-label="Apagar combo" onClick={() => remove(c.id)}><Trash2 /></Button>
              </div>
            </div>
            <label className="flex items-start gap-2 rounded bg-muted/40 p-2 text-xs">
              <Switch checked={c.rotate} onCheckedChange={(v) => update(c.id, { rotate: v })} aria-label="Rotacionar modelos" />
              <span><span className="font-medium">Rotacionar</span> <span className="text-muted-foreground">— cada pedido começa por um modelo diferente da lista. A conversa do cliente segue junto, então o contexto não se perde.</span></span>
            </label>
            <MemberList list={list} onChange={(l) => update(c.id, { members: l })} />
            <Button size="sm" variant="outline" onClick={() => setEditing(editing === c.id ? null : c.id)}>
              <Plus /> {editing === c.id ? "Fechar" : "Adicionar modelos"}
            </Button>
            {editing === c.id && (
              <ModelPicker
                isOn={(cid, m) => list.some((x) => x.connection_id === cid && x.model === m)}
                onToggle={(cid, m) => {
                  const inList = list.some((x) => x.connection_id === cid && x.model === m);
                  if (inList && list.length <= 2) { toast.error("O combo precisa de pelo menos 2 modelos."); return; }
                  update(c.id, { members: inList ? list.filter((x) => !(x.connection_id === cid && x.model === m)) : [...list, { connection_id: cid, model: m }] });
                }}
                onAll={(cid, models) => {
                  const fresh = models.filter((m) => !list.some((x) => x.connection_id === cid && x.model === m)).map((m) => ({ connection_id: cid, model: m }));
                  if (fresh.length) update(c.id, { members: [...list, ...fresh] });
                }}
              />
            )}
          </div>
        );
      })}
    </section>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDown, ArrowUp, Layers, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { comboMembers, type ComboMember } from "@/lib/combos";
import { connectionsQuery } from "./ConnectionsSection";
import { Empty } from "./KeysSection";

export const combosQuery = {
  queryKey: ["model-combos"],
  queryFn: async () => {
    const { data, error } = await supabase.from("model_combos").select("id, name, enabled, members, created_at").order("created_at");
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
  const [pick, setPick] = useState("");
  const options = conns.flatMap((c) => c.models.map((m) => ({ value: `${c.id}|${m}`, label: `${m} · ${c.name}` })));
  const connName = (id: string) => conns.find((c) => c.id === id)?.name ?? "conexão removida";
  const refresh = () => qc.invalidateQueries({ queryKey: ["model-combos"] });

  function add() {
    const [connection_id, ...rest] = pick.split("|");
    const model = rest.join("|");
    if (!connection_id || !model || members.some((m) => m.connection_id === connection_id && m.model === model)) return;
    setMembers([...members, { connection_id, model }]);
    setPick("");
  }
  function move(list: ComboMember[], i: number, d: number) {
    const next = [...list];
    const [item] = next.splice(i, 1);
    next.splice(i + d, 0, item!);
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
  async function update(id: string, patch: { enabled?: boolean; members?: ComboMember[] }) {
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
          <span className="w-5 text-muted-foreground">{i + 1}.</span>
          <span className="min-w-0 flex-1 truncate">{m.model} <span className="text-muted-foreground">· {connName(m.connection_id)}</span></span>
          <Button size="icon" variant="ghost" className="size-7" aria-label="Subir" disabled={i === 0} onClick={() => onChange(move(list, i, -1))}><ArrowUp /></Button>
          <Button size="icon" variant="ghost" className="size-7" aria-label="Descer" disabled={i === list.length - 1} onClick={() => onChange(move(list, i, 1))}><ArrowDown /></Button>
          <Button size="icon" variant="ghost" className="size-7" aria-label="Tirar do combo" onClick={() => onChange(list.filter((_, j) => j !== i))}><X /></Button>
        </li>
      ))}
    </ol>
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Combos</h2>
        <p className="text-sm text-muted-foreground">Junte modelos de conexões diferentes. Se o 1º falhar, o próximo da lista responde automaticamente.</p>
      </div>
      <div className="terminal-card space-y-3 p-4">
        <Input placeholder="Nome do combo (ex.: claude-auto)" value={name} onChange={(e) => setName(e.target.value)} className="font-mono" />
        <div className="flex gap-2">
          <Select value={pick} onValueChange={setPick}>
            <SelectTrigger aria-label="Modelo para o combo" className="min-w-0 flex-1 font-mono text-xs"><SelectValue placeholder="Escolha um modelo" /></SelectTrigger>
            <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value} className="font-mono text-xs">{o.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={add} disabled={!pick}><Plus /> Adicionar</Button>
        </div>
        <MemberList list={members} onChange={setMembers} />
        <Button onClick={save}><Layers /> Criar combo</Button>
      </div>
      {combos.length === 0 && <Empty text="Nenhum combo criado ainda." />}
      {combos.map((c) => {
        const list = comboMembers(c.members);
        return (
          <div key={c.id} className="terminal-card space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-medium">{c.name} <span className="text-xs text-muted-foreground">({list.length} modelos)</span></span>
              <div className="flex items-center gap-2">
                <Switch checked={c.enabled} onCheckedChange={(v) => update(c.id, { enabled: v })} aria-label="Ativar combo" />
                <Button size="icon" variant="ghost" aria-label="Apagar combo" onClick={() => remove(c.id)}><Trash2 /></Button>
              </div>
            </div>
            <MemberList list={list} onChange={(l) => update(c.id, { members: l })} />
          </div>
        );
      })}
    </section>
  );
}

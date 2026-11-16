import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aliasNameTaken } from "@/lib/aliases";
import { connectionsQuery } from "./ConnectionsSection";
import { combosQuery } from "./CombosSection";
import { Empty } from "./KeysSection";

export const aliasesQuery = {
  queryKey: ["model-aliases"],
  queryFn: async () => {
    const { data, error } = await supabase.from("model_aliases").select("id, name, enabled, connection_id, model, created_at").order("created_at");
    if (error) throw error;
    return data;
  },
};

export function AliasesSection() {
  const qc = useQueryClient();
  const { data: aliases = [] } = useQuery(aliasesQuery);
  const { data: conns = [] } = useQuery(connectionsQuery);
  const { data: combos = [] } = useQuery(combosQuery);
  const [name, setName] = useState("");
  const [pick, setPick] = useState("");
  const options = conns.flatMap((c) => c.models.map((m) => ({ value: `${c.id}|${m}`, label: `${m} · ${c.name}` })));
  const connName = (id: string) => conns.find((c) => c.id === id)?.name ?? "conexão removida";
  const refresh = () => qc.invalidateQueries({ queryKey: ["model-aliases"] });

  async function save() {
    const clean = name.trim();
    const [connection_id, ...rest] = pick.split("|");
    const model = rest.join("|");
    if (!clean || !connection_id || !model) { toast.error("Dê um nome e escolha o modelo que vai responder."); return; }
    if (aliasNameTaken(clean, [...conns, { names: combos.map((c) => c.name) }, { names: aliases.map((a) => a.name) }])) {
      toast.error("Esse nome já é de um modelo, combo ou apelido. Use outro nome.");
      return;
    }
    const { error } = await supabase.from("model_aliases").insert({ name: clean, connection_id, model });
    if (error) { toast.error(error.code === "23505" ? "Já existe um apelido com esse nome." : "Não foi possível criar o apelido."); return; }
    setName(""); setPick(""); refresh(); toast.success("Apelido criado.");
  }
  async function update(id: string, patch: { enabled?: boolean }) {
    const { error } = await supabase.from("model_aliases").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível salvar."); else refresh();
  }
  async function remove(id: string) {
    const { error } = await supabase.from("model_aliases").delete().eq("id", id);
    if (error) toast.error("Não foi possível apagar."); else refresh();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Apelidos</h2>
        <p className="text-sm text-muted-foreground">Dê outro nome a um modelo. O cliente vê o apelido, mas quem responde é o modelo do fornecedor.</p>
      </div>
      <div className="terminal-card space-y-3 p-4">
        <Input placeholder="Nome que o cliente vai usar (ex.: Nexa Pro)" value={name} onChange={(e) => setName(e.target.value)} className="font-mono" />
        <div className="flex gap-2">
          <Select value={pick} onValueChange={setPick}>
            <SelectTrigger aria-label="Modelo que responde pelo apelido" className="min-w-0 flex-1 font-mono text-xs"><SelectValue placeholder="Modelo que responde por trás" /></SelectTrigger>
            <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value} className="font-mono text-xs">{o.label}</SelectItem>)}</SelectContent>
          </Select>
          <Button onClick={save} disabled={!pick || !name.trim()}><Plus /> Criar apelido</Button>
        </div>
      </div>
      {aliases.length === 0 && <Empty text="Nenhum apelido criado ainda." />}
      {aliases.map((a) => (
        <div key={a.id} className="terminal-card flex items-center justify-between gap-2 p-4">
          <div className="min-w-0">
            <p className="truncate font-mono font-medium"><Tag className="mr-1 inline size-3.5 text-primary" />{a.name}</p>
            <p className="truncate font-mono text-xs text-muted-foreground">responde por {a.model} · {connName(a.connection_id)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={a.enabled} onCheckedChange={(v) => update(a.id, { enabled: v })} aria-label="Ativar apelido" />
            <Button size="icon" variant="ghost" aria-label="Apagar apelido" onClick={() => remove(a.id)}><Trash2 /></Button>
          </div>
        </div>
      ))}
    </section>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, RefreshCw, Plug, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchConnectionModels } from "@/lib/gateway.functions";
import { usesComboCatalog } from "@/lib/connection-models";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Empty } from "./KeysSection";

export const connectionsQuery = {
  queryKey: ["connections"],
  queryFn: async () => {
    const { data, error } = await supabase.from("connections").select("id, name, base_url, enabled, status, models, last_checked_at, created_at").order("created_at");
    if (error) throw error;
    return data;
  },
};

export function useModelPuller() {
  const qc = useQueryClient();
  const pull = useServerFn(fetchConnectionModels);
  const [busy, setBusy] = useState<string | null>(null);
  async function run(id: string) {
    setBusy(id);
    try {
      const r = await pull({ data: { id } });
      if (r.status === "online") toast.success(`${r.models.length} modelos encontrados`);
      else toast.error(r.message || "Não foi possível conectar");
    } catch (e) { toast.error((e as Error).message); }
    setBusy(null);
    qc.invalidateQueries({ queryKey: ["connections"] });
  }
  return { run, busy };
}

export function ConnectionsSection() {
  const qc = useQueryClient();
  const { data: conns = [] } = useQuery(connectionsQuery);
  const { run, busy } = useModelPuller();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", base_url: "https://api.openai.com/v1", api_key: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["connections"] });

  async function add() {
    try { new URL(form.base_url); } catch { { toast.error("URL inválida"); return; } }
    setSaving(true);
    try {
      if (editingId) {
        const { error } = await supabase.from("connections").update({ name: form.name.trim(), base_url: form.base_url.trim(), ...(form.api_key.trim() ? { api_key: form.api_key.trim() } : {}) }).eq("id", editingId);
        if (error) throw error;
        setOpen(false); setForm({ name: "", base_url: "https://api.openai.com/v1", api_key: "" });
        toast.success("Conexão atualizada");
        refresh(); void run(editingId);
      } else {
        const { data, error } = await supabase.from("connections").insert(form).select("id").single();
        if (error) throw error;
        setOpen(false); setForm({ name: "", base_url: "https://api.openai.com/v1", api_key: "" });
        refresh(); void run(data.id);
      }
    } catch { toast.error("Não foi possível salvar a conexão. Tente novamente."); }
    finally { setSaving(false); }
  }

  const color = (s: string) => (s === "online" ? "default" : s === "unknown" ? "secondary" : "destructive") as "default" | "secondary" | "destructive";

  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Conexões</h2>
          <p className="text-sm text-muted-foreground">Servidores que o gateway encaminha as requisições.</p>
        </div>
        <Button onClick={() => { setEditingId(null); setForm({ name: "", base_url: "https://api.openai.com/v1", api_key: "" }); setOpen(true); }}><Plus /> Nova conexão</Button>
      </div>
      {conns.length === 0 && <Empty text="Nenhuma conexão cadastrada." />}
      <div className="grid gap-3">
        {conns.map((c) => (
          <div key={c.id} className="terminal-card flex flex-col gap-3 p-4 md:flex-row md:items-center">
            <Plug className="hidden size-5 text-primary md:block" />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2"><span className="break-words font-medium">{c.name}</span><Badge variant={color(c.status)}>{c.status}</Badge></div>
              <p className="truncate font-mono text-xs text-muted-foreground">{c.base_url}</p>
              <p className="text-xs text-muted-foreground">{c.models.length} {usesComboCatalog(c) ? "combos" : "modelos"}{c.last_checked_at && ` · verificado ${new Date(c.last_checked_at).toLocaleString("pt-BR")}`}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="icon" variant="outline" aria-label={`Editar ${c.name}`} title="Editar conexão" onClick={() => { setEditingId(c.id); setForm({ name: c.name, base_url: c.base_url, api_key: "" }); setOpen(true); }}><Pencil /></Button>
              <Switch checked={c.enabled} aria-label="Ativa" onCheckedChange={async (v) => { await supabase.from("connections").update({ enabled: v }).eq("id", c.id); refresh(); }} />
              <Button size="sm" variant="outline" disabled={busy === c.id} onClick={() => run(c.id)}><RefreshCw className={busy === c.id ? "animate-spin" : ""} /> Testar</Button>
              <Button size="icon" variant="ghost" aria-label="Excluir" onClick={async () => { await supabase.from("connections").delete().eq("id", c.id); refresh(); }}><Trash2 /></Button>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) setForm({ name: "", base_url: "https://api.openai.com/v1", api_key: "" }); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingId ? "Editar conexão" : "Nova conexão"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2"><Label>Nome</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="OpenAI principal" /></div>
            <div className="space-y-2"><Label>URL base</Label><Input className="font-mono" value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="provider-api-key">{editingId ? "Nova chave do provedor" : "Chave do provedor"}</Label><Input id="provider-api-key" type="password" autoComplete="new-password" className="font-mono" value={form.api_key} placeholder={editingId ? "Deixe vazio para manter a chave atual" : ""} onChange={(e) => setForm({ ...form, api_key: e.target.value })} /></div>
          </div>
          <DialogFooter><Button disabled={saving || !form.name.trim() || (!editingId && !form.api_key.trim())} onClick={add}>{saving ? "Salvando…" : "Salvar e testar"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

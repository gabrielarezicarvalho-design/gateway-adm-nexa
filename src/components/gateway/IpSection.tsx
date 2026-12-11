import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { keysQuery, Empty } from "./KeysSection";
import { ConnectedIps } from "./ConnectedIps";

const IP_RE = /^(\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?|[0-9a-fA-F:]+(\/\d{1,3})?)$/;

export function IpSection() {
  const qc = useQueryClient();
  const { data: keys = [] } = useQuery(keysQuery);
  const { data: rules = [] } = useQuery({
    queryKey: ["ip_rules"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ip_rules").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [ip, setIp] = useState("");
  const [type, setType] = useState("allow");
  const [keyId, setKeyId] = useState("all");
  const [note, setNote] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["ip_rules"] });

  async function add() {
    if (!IP_RE.test(ip.trim())) { toast.error("IP ou faixa inválida (ex.: 192.168.0.1 ou 10.0.0.0/24)"); return; }
    const { error } = await supabase.from("ip_rules").insert({ ip: ip.trim(), rule_type: type, api_key_id: keyId === "all" ? null : keyId, note: note || null });
    if (error) { toast.error(error.message); return; }
    setIp(""); setNote(""); refresh();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Controle de IP</h2>
        <p className="text-sm text-muted-foreground">Libere ou bloqueie IPs no gateway inteiro ou por chave.</p>
      </div>
      <div className="terminal-card grid gap-2 p-4 md:grid-cols-[1fr_auto_auto_1fr_auto]">
        <Input placeholder="192.168.0.1 ou 10.0.0.0/24" value={ip} onChange={(e) => setIp(e.target.value)} className="font-mono" />
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-full min-w-0 md:w-32"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="allow">Liberar</SelectItem><SelectItem value="block">Bloquear</SelectItem></SelectContent>
        </Select>
        <Select value={keyId} onValueChange={setKeyId}>
          <SelectTrigger className="w-full min-w-0 md:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as chaves</SelectItem>
            {keys.map((k) => <SelectItem key={k.id} value={k.id}>{k.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input placeholder="Observação" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button onClick={add}><Plus /> Adicionar</Button>
      </div>
      <ConnectedIps keys={keys} />
      <h3 className="font-display pt-2 font-semibold">Regras</h3>
      {rules.length === 0 && <Empty text="Nenhuma regra de IP." />}
      <div className="grid gap-2">
        {rules.map((r) => (
          <div key={r.id} className="terminal-card flex flex-wrap items-center gap-3 p-3">
            <Badge variant={r.rule_type === "allow" ? "default" : "destructive"}>{r.rule_type === "allow" ? "liberado" : "bloqueado"}</Badge>
            <div className="min-w-0 flex-1">
              <p className="break-all font-mono text-sm">{r.ip}</p>
              <p className="truncate text-xs text-muted-foreground">
                {r.api_key_id ? keys.find((k) => k.id === r.api_key_id)?.name ?? "chave" : "todas as chaves"}{r.note && ` · ${r.note}`}
              </p>
            </div>
            <Switch checked={r.enabled} onCheckedChange={async (v) => { await supabase.from("ip_rules").update({ enabled: v }).eq("id", r.id); refresh(); }} />
            <Button size="icon" variant="ghost" aria-label="Excluir" onClick={async () => { await supabase.from("ip_rules").delete().eq("id", r.id); refresh(); }}><Trash2 /></Button>
          </div>
        ))}
      </div>
    </section>
  );
}

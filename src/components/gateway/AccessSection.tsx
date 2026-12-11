import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { keysQuery, SCOPES, Empty } from "./KeysSection";
import { connectionsQuery } from "./ConnectionsSection";

export function AccessSection() {
  const qc = useQueryClient();
  const { data: keys = [] } = useQuery(keysQuery);
  const { data: conns = [] } = useQuery(connectionsQuery);
  const allModels = Array.from(new Set(conns.flatMap((c) => c.models))).sort();

  async function update(id: string, patch: Database["public"]["Tables"]["api_keys"]["Update"]) {
    const { error } = await supabase.from("api_keys").update(patch).eq("id", id);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["api_keys"] });
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Controle de acessos</h2>
        <p className="text-sm text-muted-foreground">Defina o que cada chave pode fazer e quais modelos pode usar.</p>
      </div>
      {keys.length === 0 && <Empty text="Crie uma chave para configurar acessos." />}
      {keys.map((k) => (
        <div key={k.id} className="terminal-card space-y-4 p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="min-w-0 break-words font-medium">{k.name}</span>
            <span className="font-mono text-xs text-muted-foreground">{k.key_prefix}…</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {SCOPES.map((s) => (
              <label key={s.id} className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-sm">
                {s.label}
                <Switch checked={k.scopes.includes(s.id)} onCheckedChange={(v) => update(k.id, { scopes: v ? [...k.scopes, s.id] : k.scopes.filter((x) => x !== s.id) })} />
              </label>
            ))}
            <label className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-sm">
              Só IPs liberados
              <Switch checked={k.ip_restricted} onCheckedChange={(v) => update(k.id, { ip_restricted: v })} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-sm">
              Limite req/min
              <Input type="number" min={1} defaultValue={k.rate_limit} className="h-8 w-24" onBlur={(e) => Number(e.target.value) !== k.rate_limit && update(k.id, { rate_limit: Number(e.target.value) })} />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-sm">
              Máx. simultâneas
              <Input aria-label={`Máximo de chamadas simultâneas de ${k.name}`} type="number" min={1} placeholder="Sem limite" defaultValue={k.max_concurrent ?? ""} className="h-8 w-24" onBlur={(e) => {
                const next = e.target.value.trim() === "" ? null : Number(e.target.value);
                if (next !== k.max_concurrent) update(k.id, { max_concurrent: next });
              }} />
            </label>
          </div>
          <div>
            <p className="mb-2 text-sm text-muted-foreground">
              Modelos liberados {k.allowed_models.length === 0 && "(todos)"} — toque para alternar
            </p>
            {allModels.length === 0 ? (
              <p className="font-mono text-xs text-muted-foreground">Puxe modelos em Conexões para restringir.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {allModels.map((m) => {
                  const on = k.allowed_models.includes(m);
                  return (
                    <button key={m} onClick={() => update(k.id, { allowed_models: on ? k.allowed_models.filter((x) => x !== m) : [...k.allowed_models, m] })}>
                      <Badge variant={on ? "default" : "outline"} className="max-w-full whitespace-normal break-all font-mono">{m}</Badge>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

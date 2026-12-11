import { useQuery } from "@tanstack/react-query";
import { Wifi } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Empty } from "./KeysSection";

interface ConnectedIpsProps { keys: readonly { id: string; name: string }[] }

const fmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** IPs que já usaram cada chave, do mais recente para o mais antigo. */
export function ConnectedIps({ keys }: ConnectedIpsProps) {
  const { data: ips = [], isLoading } = useQuery({
    queryKey: ["api_key_ips"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("api_key_ips")
        .select("id, api_key_id, ip, requests_count, first_seen_at, last_seen_at")
        .order("last_seen_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
  const name = (id: string) => keys.find((k) => k.id === id)?.name ?? "Chave removida";
  return (
    <div className="space-y-2">
      <h3 className="font-display flex items-center gap-2 font-semibold"><Wifi className="size-4 text-primary" /> IPs conectados às chaves</h3>
      {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p>
        : ips.length === 0 ? <Empty text="Nenhum IP registrado ainda. Eles aparecem quando uma chave for usada." />
        : (
          <div className="grid gap-2">
            {ips.map((r) => (
              <div key={r.id} className="terminal-card grid min-w-0 grid-cols-1 items-center gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm">{r.ip}</p>
                  <p className="truncate text-xs text-muted-foreground">{name(r.api_key_id)} · desde {fmt.format(new Date(r.first_seen_at))}</p>
                </div>
                <div className="border-t pt-2 text-xs text-muted-foreground sm:border-t-0 sm:pt-0 sm:text-right">
                  <p className="font-mono text-foreground">{r.requests_count} chamadas</p>
                  <p>último uso {fmt.format(new Date(r.last_seen_at))}</p>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

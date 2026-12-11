import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usesComboCatalog } from "@/lib/connection-models";
import { orderModelDisplay } from "@/lib/model-display-order";
import { connectionsQuery, useModelPuller } from "./ConnectionsSection";
import { Empty } from "./KeysSection";

export function ModelsSection() {
  const { data: conns = [] } = useQuery(connectionsQuery);
  const { run, busy } = useModelPuller();
  const [q, setQ] = useState("");
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-xl font-semibold">Modelos</h2>
        <p className="text-sm text-muted-foreground">Puxe a lista de modelos disponíveis em cada chave conectada.</p>
      </div>
      <div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" placeholder="Filtrar modelos" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {conns.length === 0 && <Empty text="Adicione uma conexão para puxar modelos." />}
      {conns.map((c) => {
        const list = orderModelDisplay(c.models, (name) => name).filter((m) => m.toLowerCase().includes(q.toLowerCase()));
        return (
          <div key={c.id} className="terminal-card p-4">
            <div className="mb-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0 break-words font-medium">{c.name} <span className="font-mono text-xs text-muted-foreground">({c.models.length})</span></span>
              <Button size="sm" disabled={busy === c.id} onClick={() => run(c.id)}><Download /> {busy === c.id ? "Puxando…" : usesComboCatalog(c) ? "Puxar combos" : "Puxar modelos"}</Button>
            </div>
            {list.length === 0 ? <p className="font-mono text-xs text-muted-foreground">Nenhum modelo.</p> : (
              <ul className="grid max-h-72 gap-1 overflow-auto font-mono text-xs sm:grid-cols-2">
                {list.map((m) => <li key={m} className="min-w-0 break-all rounded bg-muted/40 px-2 py-2">{m}</li>)}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

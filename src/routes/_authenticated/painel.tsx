import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyRound, ShieldCheck, Globe, Plug, Boxes, LogOut, MessageSquare, Layers, ScrollText, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { KeysSection, keysQuery } from "@/components/gateway/KeysSection";
import { AccessSection } from "@/components/gateway/AccessSection";
import { ClientConfig } from "@/components/gateway/ClientConfig";
import { IpSection } from "@/components/gateway/IpSection";
import { ConnectionsSection, connectionsQuery } from "@/components/gateway/ConnectionsSection";
import { CombosSection } from "@/components/gateway/CombosSection";
import { LogsSection } from "@/components/gateway/LogsSection";
import { ModelsSection } from "@/components/gateway/ModelsSection";
import { PasswordChange } from "@/components/gateway/PasswordChange";
import { TokenUsageCard } from "@/components/gateway/TokenUsageCard";
import { AccountActivityCard } from "@/components/gateway/AccountActivityCard";
import { PanelChat } from "@/components/gateway/PanelChat";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/painel")({
  validateSearch: (search: Record<string, unknown>): { tab?: "logs" } => search["tab"] === "logs" ? { tab: "logs" } : {},
  head: () => ({
    meta: [
      { title: "Painel — Tokens Gateway" },
      { name: "description", content: "Controle de chaves, acessos, IPs, conexões e modelos." },
      { property: "og:title", content: "Painel — Tokens Gateway" },
      { property: "og:description", content: "Controle de chaves, acessos, IPs, conexões e modelos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Painel,
});

const TABS = [
  { id: "keys", label: "Chaves", icon: KeyRound, el: KeysSection },
  { id: "access", label: "Acessos", icon: ShieldCheck, el: AccessSection },
  { id: "client-access", label: "Configuração", icon: Settings, el: ClientConfig },
  { id: "ip", label: "IPs", icon: Globe, el: IpSection },
  { id: "conn", label: "Conexões", icon: Plug, el: ConnectionsSection },
  { id: "models", label: "Modelos", icon: Boxes, el: ModelsSection },
  { id: "combos", label: "Combos", icon: Layers, el: CombosSection },
  { id: "logs", label: "Logs", icon: ScrollText, el: LogsSection },
  { id: "chat", label: "Chat token", icon: MessageSquare, el: PanelChat },
] as const;

function Painel() {
  const search = Route.useSearch();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(search.tab ?? "keys");
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data: keys = [] } = useQuery(keysQuery);
  const { data: conns = [] } = useQuery(connectionsQuery);
  const Active = TABS.find((t) => t.id === tab)?.el ?? KeysSection;

  async function logout() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }

  const stats = [
    { label: "Chaves ativas", value: keys.filter((k) => k.status === "active").length },
    { label: "Revogadas", value: keys.filter((k) => k.status !== "active").length },
    { label: "Conexões online", value: conns.filter((c) => c.status === "online").length },
    { label: "Modelos", value: new Set(conns.flatMap((c) => c.models)).size },
  ];

  return (
    <div className="panel-mobile grid-bg min-h-screen min-w-0">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:flex sm:justify-between sm:px-4">
          <span className="min-w-0 truncate font-display text-base font-bold sm:text-lg">Tokens<span className="text-primary">/</span>Gateway</span>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <span className="hidden font-mono text-xs text-muted-foreground sm:inline">{user.email}</span>
            <PasswordChange />
            <Button size="sm" variant="ghost" onClick={logout}><LogOut /> Sair</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto min-w-0 max-w-6xl space-y-5 px-3 py-4 sm:space-y-6 sm:px-4 sm:py-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="terminal-card min-w-0 px-4 pb-4 pt-6 sm:pt-10">
              <p className="break-words font-mono text-3xl font-bold text-primary sm:text-5xl">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
          <div className="col-span-2 min-w-0 md:col-span-1"><TokenUsageCard userId={user.id} /></div>
        </div>
        <AccountActivityCard userId={user.id} onManage={() => setTab("keys")} />
        <nav aria-label="Abas do painel" className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-1">
          {TABS.map((t) => (
            <Button variant="ghost" key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={cn("tab-pill h-16 min-w-0 flex-col justify-center gap-1 rounded-md px-1 py-2 text-[11px] sm:h-auto sm:flex-row sm:rounded-full sm:px-3 sm:text-xs", tab === t.id && "tab-pill-active")}>
              <t.icon className="size-4" /> {t.label}
            </Button>
          ))}
        </nav>
        <Active />
      </main>
    </div>
  );
}

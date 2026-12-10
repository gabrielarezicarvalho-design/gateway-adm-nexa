import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { KeyRound, ShieldCheck, Globe, Plug, Boxes, LogOut, MessageSquare, Layers, Tag, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { KeysSection, keysQuery } from "@/components/gateway/KeysSection";
import { AccessSection } from "@/components/gateway/AccessSection";
import { ClientConfig } from "@/components/gateway/ClientConfig";
import { IpSection } from "@/components/gateway/IpSection";
import { ConnectionsSection, connectionsQuery } from "@/components/gateway/ConnectionsSection";
import { CombosSection } from "@/components/gateway/CombosSection";
import { AliasesSection } from "@/components/gateway/AliasesSection";
import { ModelsSection } from "@/components/gateway/ModelsSection";
import { PasswordChange } from "@/components/gateway/PasswordChange";
import { TokenUsageCard } from "@/components/gateway/TokenUsageCard";
import { AccountActivityCard } from "@/components/gateway/AccountActivityCard";
import { PanelChat } from "@/components/gateway/PanelChat";

export const Route = createFileRoute("/_authenticated/painel")({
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
  { id: "aliases", label: "Apelidos", icon: Tag, el: AliasesSection },
  { id: "chat", label: "Chat token", icon: MessageSquare, el: PanelChat },
] as const;

function Painel() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("keys");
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
    <div className="grid-bg min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-display text-lg font-bold">Tokens<span className="text-primary">/</span>Gateway</span>
          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-xs text-muted-foreground sm:inline">{user.email}</span>
            <PasswordChange />
            <Button size="sm" variant="ghost" onClick={logout}><LogOut /> Sair</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="terminal-card px-4 pb-4 pt-10">
              <p className="font-mono text-5xl font-bold text-primary">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </div>
          ))}
          <TokenUsageCard userId={user.id} />
        </div>
        <AccountActivityCard userId={user.id} onManage={() => setTab("keys")} />
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4">
          {TABS.map((t) => (
            <Button variant="ghost" key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={`tab-pill ${tab === t.id ? "tab-pill-active" : ""}`}>
              <t.icon className="size-4" /> {t.label}
            </Button>
          ))}
        </nav>
        <Active />
      </main>
    </div>
  );
}

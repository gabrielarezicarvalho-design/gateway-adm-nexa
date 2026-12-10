import { type UIMessage } from "ai";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Asterisk, MessageSquare, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { threadsQuery } from "@/lib/chat-queries";
import { connectionsQuery } from "./ConnectionsSection";
import { Button } from "@/components/ui/button";
import { ChatSession } from "./ChatSession";
import { cn } from "@/lib/utils";

export interface ChatWorkspaceProps {
  threadId?: string;
  initialMessages?: UIMessage[];
  embedded?: boolean;
  onThreadChange?: (threadId: string | undefined) => void;
}

export function ChatWorkspace({
  threadId,
  initialMessages = [],
  embedded = false,
  onThreadChange,
}: ChatWorkspaceProps) {
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: threads = [] } = useQuery(threadsQuery);
  const { data: connections = [] } = useQuery(connectionsQuery);
  const [creating, setCreating] = useState(false);
  async function createThread() {
    setCreating(true);
    const { data, error } = await supabase.from("chat_threads").insert({}).select("id").single();
    setCreating(false);
    if (error) {
      toast.error("Não foi possível criar a conversa.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["chat-threads"] });
    if (onThreadChange) onThreadChange(data.id);
    else nav({ to: "/chat/$threadId", params: { threadId: data.id } });
  }
  async function removeThread(id: string) {
    const { error } = await supabase.from("chat_threads").delete().eq("id", id);
    if (error) {
      toast.error("Não foi possível excluir a conversa.");
      return;
    }
    await qc.invalidateQueries({ queryKey: ["chat-threads"] });
    if (id === threadId) {
      if (onThreadChange) onThreadChange(undefined);
      else nav({ to: "/chat" });
    }
  }
  return (
    <div className={cn(!embedded && "grid-bg min-h-screen")}>
      {!embedded && <header className="border-b bg-background/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/painel" className="font-display text-lg font-bold">
            Tokens<span className="text-primary">/</span>Gateway
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/painel">
              <ArrowLeft /> Painel
            </Link>
          </Button>
        </div>
      </header>}
      <div className={cn(!embedded && "mx-auto max-w-6xl px-4 py-6")}>
        <div className="grid min-w-0 overflow-hidden rounded-lg border bg-background md:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="flex min-w-0 flex-col border-b bg-sidebar p-4 md:border-r md:border-b-0">
            <div className="mb-5 flex items-center gap-2 px-1 text-base font-semibold"><Asterisk className="size-6 text-primary" /> Chat token</div>
            <Button variant="outline" className="mb-5 w-full justify-start border-border bg-transparent" disabled={creating} onClick={createThread}>
              <Plus /> Nova conversa
            </Button>
            <p className="mb-2 px-2 text-xs text-muted-foreground">Suas conversas</p>
            <div className="flex max-h-40 gap-1 overflow-auto md:max-h-[500px] md:flex-col">
              {threads.length === 0 && <p className="px-2 py-3 text-xs text-muted-foreground">Nenhuma conversa ainda</p>}
              {threads.map((t) => (
                <div
                  key={t.id}
                  className={cn("group flex min-w-0 shrink-0 items-center rounded-md hover:bg-sidebar-accent md:shrink", t.id === threadId && "bg-sidebar-accent")}
                >
                  {onThreadChange ? <Button variant="ghost" className="min-w-0 flex-1 justify-start" onClick={() => onThreadChange(t.id)} aria-pressed={t.id === threadId}>
                    <span className="max-w-44 truncate">{t.title}</span>
                  </Button> : <Button asChild variant="ghost" className="min-w-0 flex-1 justify-start">
                    <Link to="/chat/$threadId" params={{ threadId: t.id }}>
                      <span className="max-w-44 truncate">{t.title}</span>
                    </Link>
                  </Button>}
                  <Button
                    variant="ghost"
                    className="shrink-0 text-muted-foreground md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    size="icon-sm"
                    title="Excluir conversa"
                    aria-label={`Excluir conversa ${t.title}`}
                    onClick={() => removeThread(t.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </aside>
          {threadId ? (
            <ChatSession
              key={threadId}
              threadId={threadId}
              initialMessages={initialMessages}
              connections={connections}
            />
          ) : (
            <div className="flex min-h-[480px] min-w-0 flex-col items-center justify-center gap-6 px-6 py-12 text-center md:min-h-[680px]">
              <Asterisk className="size-14 text-primary" strokeWidth={1.5} />
              <h2 className="chat-welcome text-3xl sm:text-4xl">Por onde começamos?</h2>
              <Button variant="outline" className="h-12 gap-3 px-6" onClick={createThread} disabled={creating}>
                <MessageSquare className="size-4" /> Iniciar conversa
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


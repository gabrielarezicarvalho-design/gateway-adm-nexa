import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { ChatWorkspace } from "./ChatWorkspace";
import { threadMessagesQuery } from "@/lib/chat-queries";
import { Button } from "@/components/ui/button";

export function PanelChat() {
  const [threadId, setThreadId] = useState<string>();
  const messages = useQuery({
    ...threadMessagesQuery(threadId ?? ""),
    enabled: Boolean(threadId),
  });

  if (threadId && messages.isPending) {
    return <div role="status" className="flex min-h-80 items-center justify-center gap-2 text-muted-foreground"><LoaderCircle className="size-5 animate-spin" /> Carregando conversa…</div>;
  }
  if (threadId && messages.isError) {
    return <div role="alert" className="space-y-3 py-8"><p className="text-destructive">Não foi possível carregar a conversa.</p><Button variant="outline" onClick={() => messages.refetch()}>Tentar novamente</Button><Button variant="ghost" onClick={() => setThreadId(undefined)}>Voltar às conversas</Button></div>;
  }
  return <ChatWorkspace embedded {...(threadId ? { threadId } : {})} initialMessages={messages.data ?? []} onThreadChange={setThreadId} />;
}
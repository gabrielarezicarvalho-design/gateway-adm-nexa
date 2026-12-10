import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Copy, MessageSquare, Plus, Terminal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { threadsQuery } from "@/lib/chat-queries";
import { connectionsQuery } from "./ConnectionsSection";
import { combosQuery } from "./CombosSection";
import { aliasesQuery } from "./AliasesSection";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageAction,
  MessageActions,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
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
        <div className="mb-5 flex items-center gap-2">
          <MessageSquare className="size-5 text-primary" />
          <h2 className="font-display text-xl font-semibold">Chat token</h2>
        </div>
        <div className="grid min-w-0 gap-5 md:grid-cols-[230px_minmax(0,1fr)]">
          <aside className="min-w-0 border-b pb-4 md:border-r md:border-b-0 md:pr-4">
            <Button className="mb-3 w-full" disabled={creating} onClick={createThread}>
              <Plus /> Nova conversa
            </Button>
            <div className="flex max-h-40 gap-1 overflow-auto md:max-h-[650px] md:flex-col">
              {threads.map((t) => (
                <div
                  key={t.id}
                  className={cn("flex min-w-0 shrink-0 items-center rounded-md md:shrink", t.id === threadId && "bg-accent")}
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
            <div className="flex min-h-80 flex-col items-center justify-center gap-4">
              <Terminal className="size-10 text-primary" />
              <h2 className="font-display text-lg">Tokens / Chat</h2>
              <Button onClick={createThread} disabled={creating}>
                <Plus /> Nova conversa
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ChatSession({
  threadId,
  initialMessages,
  connections,
}: {
  threadId: string;
  initialMessages: UIMessage[];
  connections: { id: string; name: string; enabled: boolean; models: string[] }[];
}) {
  const { data: combos = [] } = useQuery(combosQuery);
  const { data: aliases = [] } = useQuery(aliasesQuery);
  const options: { value: string; connectionId?: string; comboId?: string; aliasId?: string; model: string; label: string }[] = [
    ...combos.filter((c) => c.enabled).map((c) => ({ value: `combo:${c.id}`, comboId: c.id, model: c.name, label: `${c.name} · combo` })),
    ...aliases.filter((a) => a.enabled).map((a) => ({ value: `alias:${a.id}`, aliasId: a.id, model: a.name, label: `${a.name} · apelido` })),
    ...connections
    .filter((c) => c.enabled)
    .flatMap((c) =>
      c.models.map((model) => ({
        value: `${c.id}:${model}`,
        connectionId: c.id,
        model,
        label: `${model} · ${c.name}`,
      })),
    ),
  ];
  const [selection, setSelection] = useState(options[0]?.value ?? "");
  const selected = options.find((o) => o.value === selection);
  const [input, setInput] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const qc = useQueryClient();
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        fetch: async (url, init) => {
          const { data } = await supabase.auth.getSession();
          const headers = new Headers(init?.headers);
          if (data.session) headers.set("Authorization", `Bearer ${data.session.access_token}`);
          const response = await fetch(url, { ...init, headers });
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(body?.message || `Falha no teste (${response.status}).`);
          }
          return response;
        },
      }),
    [],
  );
  const { messages, sendMessage, status, stop, error } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    onError: (e) => toast.error(e.message),
    onFinish: () => {
      qc.invalidateQueries({ queryKey: ["chat-threads"] });
      qc.invalidateQueries({ queryKey: ["chat-messages", threadId] });
    },
  });
  const busy = status === "submitted" || status === "streaming";
  useEffect(() => {
    if (
      !busy &&
      (!document.activeElement ||
        document.activeElement === document.body ||
        document.activeElement === textarea.current)
    )
      textarea.current?.focus();
  }, [busy, threadId]);
  return (
    <section className="flex h-[calc(100dvh-280px)] min-h-80 min-w-0 flex-col gap-3 md:h-[min(720px,80dvh)]">
      <Select
        value={selected?.value ?? ""}
        onValueChange={setSelection}
        disabled={busy || !options.length}
      >
        <SelectTrigger aria-label="Modelo" className="w-full font-mono text-xs">
          <SelectValue placeholder="Nenhum modelo em uma conexão ativa" />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} className="font-mono text-xs">
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Conversation className="min-h-0 border-y">
        <ConversationContent className="gap-5 px-1 py-4">
          {messages.length === 0 && (
            <ConversationEmptyState
              title="Tokens / Chat"
              description={selected?.model ?? "Nenhum modelo disponível"}
              icon={<Terminal className="size-8 text-primary" />}
            />
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <span className="font-mono text-xs text-muted-foreground">
                {message.role === "user" ? "Você" : "Resposta"}
              </span>
              <MessageContent
                className={
                  message.role === "user"
                    ? "bg-primary text-primary-foreground group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                    : ""
                }
              >
                {message.parts.map((part, i) =>
                  part.type === "text" ? (
                    <MessageResponse key={i}>{part.text}</MessageResponse>
                  ) : null,
                )}
              </MessageContent>
              {message.role === "assistant" && (
                <MessageActions>
                  <MessageAction
                    tooltip="Copiar resposta"
                    onClick={() =>
                      navigator.clipboard.writeText(
                        message.parts
                          .filter((p) => p.type === "text")
                          .map((p) => p.text)
                          .join("\n"),
                      )
                    }
                  >
                    <Copy />
                  </MessageAction>
                </MessageActions>
              )}
            </Message>
          ))}
          {status === "submitted" && <Shimmer className="text-sm">Aguardando resposta…</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton aria-label="Ir para a última mensagem" />
      </Conversation>
      {error && (
        <p role="alert" className="break-words text-sm text-destructive">
          {error.message}
        </p>
      )}
      <PromptInput
        onSubmit={async ({ text }) => {
          if (!text.trim() || !selected || busy) return;
          setInput("");
          textarea.current?.focus();
          await sendMessage(
            { text },
            { body: { threadId, connectionId: selected.connectionId, comboId: selected.comboId, aliasId: selected.aliasId, model: selected.model } },
          );
          textarea.current?.focus();
          qc.invalidateQueries({ queryKey: ["chat-threads"] });
        }}
      >
        <PromptInputTextarea
          ref={textarea}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Digite sua mensagem de teste…"
          aria-label="Mensagem de teste"
          autoFocus
          disabled={!selected}
        />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit
            status={status}
            onStop={stop}
            aria-label={busy ? "Interromper resposta" : "Enviar mensagem"}
            title={busy ? "Interromper resposta" : "Enviar mensagem"}
            disabled={!busy && (!selected || !input.trim())}
          />
        </PromptInputFooter>
      </PromptInput>
    </section>
  );
}

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Asterisk, Copy } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { combosQuery } from "./CombosSection";
import { aliasesQuery } from "./AliasesSection";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageAction, MessageActions, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputTextarea, PromptInputFooter, PromptInputSubmit } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
export function ChatSession({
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
    <section className="flex h-[75dvh] min-h-[480px] min-w-0 flex-col px-3 pb-3 sm:h-[620px] sm:px-8 sm:pb-5 md:h-[680px] lg:px-12">
      <div className="flex min-h-16 items-center justify-between gap-3 border-b">
      <Select
        value={selected?.value ?? ""}
        onValueChange={setSelection}
        disabled={busy || !options.length}
      >
        <SelectTrigger aria-label="Modelo" className="h-11 w-full min-w-0 max-w-full border-0 bg-transparent text-sm shadow-none sm:w-auto">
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
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">Chat token</span>
      </div>
      <Conversation className="min-h-0">
        <ConversationContent className="mx-auto min-h-full w-full max-w-3xl gap-7 px-0 py-8">
          {messages.length === 0 && (
            <ConversationEmptyState
              className="min-h-72 gap-5"
              title="Por onde começamos?"
              description={selected?.model ?? "Nenhum modelo disponível"}
              icon={<Asterisk className="size-12 text-primary" strokeWidth={1.5} />}
            />
          )}
          {messages.map((message) => (
            <Message key={message.id} from={message.role}>
              <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                {message.role !== "user" && <Asterisk className="size-4 text-primary" />}
                {message.role === "user" ? "Você" : "Tokens Pro"}
              </span>
              <MessageContent
                className={
                  message.role === "user"
                    ? "group-[.is-user]:bg-secondary group-[.is-user]:text-foreground group-[.is-user]:px-5 group-[.is-user]:py-4 leading-7"
                    : "text-base leading-7"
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
        className="chat-composer mx-auto w-full max-w-3xl"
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
          className="min-h-20 px-3 pt-3 text-base sm:px-5 sm:pt-5"
          placeholder="Como posso ajudar você?"
          aria-label="Mensagem de teste"
          autoFocus
          disabled={!selected}
        />
        <PromptInputFooter className="justify-end px-3 pb-3">
          <PromptInputSubmit
            className="size-9 rounded-md"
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

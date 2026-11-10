import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChatWorkspace } from "@/components/gateway/ChatWorkspace";
import { threadsQuery, threadMessagesQuery } from "@/lib/chat-queries";
import { connectionsQuery } from "@/components/gateway/ConnectionsSection";

export const Route = createFileRoute("/_authenticated/chat_/$threadId")({
  head: () => ({
    meta: [
      { title: "Conversa de teste — Tokens Gateway" },
      {
        name: "description",
        content: "Teste um combo do seu gateway e consulte as mensagens desta conversa.",
      },
      { property: "og:title", content: "Conversa de teste — Tokens Gateway" },
      { property: "og:description", content: "Histórico da conversa de teste no Tokens Gateway." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(threadsQuery),
      context.queryClient.ensureQueryData(connectionsQuery),
      context.queryClient.ensureQueryData(threadMessagesQuery(params.threadId)),
    ]);
  },
  component: Thread,
});

function Thread() {
  const { threadId } = Route.useParams();
  const { data } = useSuspenseQuery(threadMessagesQuery(threadId));
  return <ChatWorkspace key={threadId} threadId={threadId} initialMessages={data} />;
}

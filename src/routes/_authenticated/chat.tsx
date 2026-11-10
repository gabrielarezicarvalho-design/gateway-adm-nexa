import { createFileRoute } from "@tanstack/react-router";
import { ChatWorkspace } from "@/components/gateway/ChatWorkspace";
import { threadsQuery } from "@/lib/chat-queries";
import { connectionsQuery } from "@/components/gateway/ConnectionsSection";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "Chat — Tokens Gateway" },
      {
        name: "description",
        content: "Conversas de teste dos modelos e combos conectados ao Tokens Gateway.",
      },
      { property: "og:title", content: "Chat — Tokens Gateway" },
      {
        property: "og:description",
        content: "Teste seus modelos com conversas salvas na sua conta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(threadsQuery),
      context.queryClient.ensureQueryData(connectionsQuery),
    ]);
  },
  component: () => <ChatWorkspace />,
});

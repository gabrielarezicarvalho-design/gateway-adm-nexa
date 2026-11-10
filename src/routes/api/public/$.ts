import { createFileRoute } from "@tanstack/react-router";

async function proxy(request: Request, path: string) {
  const { handleGateway } = await import("@/lib/gateway-proxy.server");
  return handleGateway(request, path);
}

export const Route = createFileRoute("/api/public/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => proxy(request, params._splat ?? ""),
      POST: ({ request, params }) => proxy(request, params._splat ?? ""),
      OPTIONS: async () => {
        const { gatewayHeaders } = await import("@/lib/gateway-proxy.server");
        return new Response(null, { status: 204, headers: gatewayHeaders });
      },
    },
  },
});

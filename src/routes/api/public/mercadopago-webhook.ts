import { createFileRoute } from "@tanstack/react-router";
import { confirmPayment } from "@/lib/plan-checkout.server";

// Unsigned trigger only: the payment is always re-read from Mercado Pago.
export const Route = createFileRoute("/api/public/mercadopago-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const type = url.searchParams.get("type") ?? url.searchParams.get("topic");
        let id = url.searchParams.get("data.id") ?? (url.searchParams.get("topic") === "payment" ? url.searchParams.get("id") : null);
        let bodyType: string | undefined;
        try { const body = await request.json() as { type?: string; data?: { id?: string | number } }; bodyType = body?.type; if (body?.data?.id) id = String(body.data.id); } catch { /* no body */ }
        if ((type ?? bodyType) && (type ?? bodyType) !== "payment") return new Response("ok");
        if (!id || !/^\d+$/.test(id)) return new Response("ok");
        try { await confirmPayment(id); } catch (e) { console.error("mercadopago webhook", e); return new Response("error", { status: 500 }); }
        return new Response("ok");
      },
    },
  },
});

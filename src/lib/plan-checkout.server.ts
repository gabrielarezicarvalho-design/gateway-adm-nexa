import { checkoutPlan } from "./plan-checkout";
import { generateGatewayKey } from "./gateway-key";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/mercadopago";
/** Panel owner whose combos and connections serve paid keys. */
const GATEWAY_OWNER_ID = "b4abb2fc-b577-4c3c-a10c-b03bfdb2cd29";
const DEV_WEBHOOK = "https://project--4bfbea07-9d67-4fd1-8358-3463e865b5dd-dev.lovable.app/api/public/mercadopago-webhook";
const LIVE_WEBHOOK = "https://project--4bfbea07-9d67-4fd1-8358-3463e865b5dd.lovable.app/api/public/mercadopago-webhook";

async function mp(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}) {
  const lovable = process.env["LOVABLE_API_KEY"];
  const conn = process.env["MERCADOPAGO_CONNECTION_KEY"];
  if (!lovable || !conn) throw new Error("Pagamento indisponível no momento.");
  const res = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": conn, "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "X-Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) { console.error(`Mercado Pago ${path} [${res.status}]: ${text}`); return { ok: false as const, status: res.status }; }
  return { ok: true as const, data: JSON.parse(text) };
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function createPlanPix(input: { plan: string; name: string; email: string; cpf: string; phone: string; requestHost: string }) {
  const plan = checkoutPlan(input.plan);
  if (!plan) throw new Error("Plano não encontrado.");
  const db = await admin();
  const email = input.email.toLowerCase();
  const { data: row, error } = await db.from("plan_payments")
    .insert({ plan_code: plan.code, name: input.name, email, amount_cents: plan.priceCents }).select("id").single();
  if (error || !row) throw new Error("Não foi possível iniciar o pagamento.");
  const [first, ...rest] = input.name.trim().split(/\s+/);
  const phone = input.phone.replace(/\D/g, "");
  const dev = /localhost|id-preview--|lovableproject\.com|-dev\.lovable\.app/.test(input.requestHost);
  const r = await mp("v1/payments", {
    method: "POST", idempotencyKey: `pix-${row.id}-1`,
    body: {
      transaction_amount: plan.priceCents / 100,
      description: `Tokens Pro - ${plan.label}`,
      payment_method_id: "pix",
      external_reference: row.id,
      notification_url: dev ? DEV_WEBHOOK : LIVE_WEBHOOK,
      payer: {
        email, first_name: first, last_name: rest.join(" ") || first,
        identification: { type: "CPF", number: input.cpf.replace(/\D/g, "") },
        ...(phone.length >= 10 ? { phone: { area_code: phone.slice(0, 2), number: phone.slice(2) } } : {}),
      },
    },
  });
  if (!r.ok) {
    await db.from("plan_payments").update({ status: "error" }).eq("id", row.id);
    throw new Error("Não foi possível gerar o PIX. Tente novamente.");
  }
  await db.from("plan_payments").update({ mp_payment_id: String(r.data.id) }).eq("id", row.id);
  const tx = r.data.point_of_interaction?.transaction_data ?? {};
  return { id: row.id, qrCode: String(tx.qr_code ?? ""), qrBase64: String(tx.qr_code_base64 ?? "") };
}

/** Reads the payment from Mercado Pago and issues the key once it is approved (safe to repeat). */
export async function confirmPayment(mpPaymentId: string): Promise<string> {
  const r = await mp(`v1/payments/${mpPaymentId}`);
  if (!r.ok) { if (r.status === 404) return "unknown"; throw new Error("fetch failed"); }
  const pay = r.data;
  const db = await admin();
  const { data: row } = await db.from("plan_payments").select("*").eq("id", String(pay.external_reference ?? "")).maybeSingle();
  if (!row) return "unknown";
  if (pay.status !== "approved") {
    if (row.status === "pending" && ["rejected", "cancelled"].includes(pay.status)) await db.from("plan_payments").update({ status: pay.status }).eq("id", row.id).eq("status", "pending");
    return String(pay.status);
  }
  if (pay.currency_id !== "BRL" || Math.round(Number(pay.transaction_amount) * 100) !== row.amount_cents) return "amount_mismatch";
  const { data: locked } = await db.from("plan_payments")
    .update({ status: "approved", approved_at: new Date().toISOString(), mp_payment_id: String(pay.id) })
    .eq("id", row.id).in("status", ["pending", "error"]).select("id").maybeSingle();
  if (!locked) return "approved";
  const plan = checkoutPlan(row.plan_code);
  if (!plan) return "approved";
  const key = generateGatewayKey();
  const { data: k, error } = await db.from("api_keys").insert({
    user_id: GATEWAY_OWNER_ID,
    name: `${plan.label} — ${row.email}`.slice(0, 80),
    key_prefix: key.slice(0, 16),
    key_hash: await sha256(key),
    plan_code: plan.keyPlan,
    token_limit: plan.tokenLimit,
    expires_at: plan.days ? new Date(Date.now() + plan.days * 86_400_000).toISOString() : null,
    client_email: row.email,
  }).select("id").single();
  if (error || !k) { console.error("key issue failed", error); await db.from("plan_payments").update({ status: "pending" }).eq("id", row.id); throw new Error("key issue failed"); }
  const { storeIssuedKey } = await import("./key-vault.server");
  await storeIssuedKey(k.id, key);
  await db.from("plan_payments").update({ api_key_id: k.id }).eq("id", row.id);
  return "approved";
}

export async function checkPlanPayment(id: string) {
  const db = await admin();
  const { data: row } = await db.from("plan_payments").select("status, mp_payment_id").eq("id", id).maybeSingle();
  if (!row) return "unknown";
  if (row.status === "approved") return "approved";
  if (!row.mp_payment_id) return row.status;
  return confirmPayment(row.mp_payment_id);
}

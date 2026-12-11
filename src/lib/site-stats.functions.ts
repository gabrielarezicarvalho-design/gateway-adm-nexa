import { createServerFn } from "@tanstack/react-start";

/** Public aggregate counters only: no per-key, per-client or private data. */
export type SiteStats = { inputTokens: number; outputTokens: number; callsToday: number; successToday: number; modelsEnabled: number };

export const getSiteStats = createServerFn({ method: "GET" }).handler(async (): Promise<SiteStats> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Brasília day start (UTC-3)
  const now = new Date();
  const br = new Date(now.getTime() - 3 * 3600_000);
  const dayStart = new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate(), 3)).toISOString();
  const [totals, calls, ok, combos] = await Promise.all([
    supabaseAdmin.from("token_usage_totals").select("input_tokens, output_tokens"),
    supabaseAdmin.from("gateway_request_logs").select("id", { count: "exact", head: true }).gte("created_at", dayStart).not("endpoint", "ilike", "%count_tokens%"),
    supabaseAdmin.from("gateway_request_logs").select("id", { count: "exact", head: true }).gte("created_at", dayStart).not("endpoint", "ilike", "%count_tokens%").eq("http_status", 200),
    supabaseAdmin.from("model_combos").select("id", { count: "exact", head: true }).eq("enabled", true),
  ]);
  const rows = totals.data ?? [];
  return {
    inputTokens: rows.reduce((s, r) => s + Number(r.input_tokens ?? 0), 0),
    outputTokens: rows.reduce((s, r) => s + Number(r.output_tokens ?? 0), 0),
    callsToday: calls.count ?? 0,
    successToday: ok.count ?? 0,
    modelsEnabled: combos.count ?? 0,
  };
});

import type { Database } from "@/integrations/supabase/types";
import { emptyRequestMetrics, type RequestMetrics } from "./request-log";
import { failureCause, sanitizeFailure, type RequestFailure } from "./request-failure";

type LogInsert = Database["public"]["Tables"]["gateway_request_logs"]["Insert"];
export async function startRequestLog(row: LogInsert) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("gateway_request_logs").insert(row).select("id").single();
    if (error) console.error("Request log start unavailable");
    return data?.id ?? null;
  } catch { console.error("Request log start unavailable"); return null; }
}

export async function finishRequestLog(id: string | null, started: number, status: number, metrics: RequestMetrics = emptyRequestMetrics(), upstreamStatus: number | null = null, failure?: RequestFailure) {
  if (!id) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("gateway_request_logs").update({ ...metrics,
      http_status: status, upstream_status: upstreamStatus, duration_ms: Math.min(2_147_483_647, Math.max(0, Math.round(performance.now() - started))),
      state: status === 499 ? "cancelled" : status >= 400 ? "failed" : "completed", updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) console.error("Request log completion unavailable");
    if (status >= 400) {
      const detail = sanitizeFailure(failure ?? { cause: failureCause(status, upstreamStatus), raw_response: null, truncated: false });
      const { error: detailError } = await supabaseAdmin.from("gateway_request_failures").upsert({ log_id: id, ...detail });
      if (detailError) console.error("Request failure detail unavailable");
    }
  } catch { console.error("Request log completion unavailable"); }
}
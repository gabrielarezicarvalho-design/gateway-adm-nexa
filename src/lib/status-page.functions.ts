import { createServerFn } from "@tanstack/react-start";

/**
 * Public status: aggregate request counts only (no key, client or model data).
 * A request "fails" only on a final 5xx from the gateway; client errors (4xx) don't count.
 */
export type StatusRange = { key: "24h" | "7d" | "30d"; requests: number; failures: number };
export type StatusDay = { day: string; requests: number; failures: number };
export type PublicStatus = {
  since: string | null;
  lastAt: string | null;
  latencyMs: number | null;
  recentRequests: number;
  recentFailures: number;
  ranges: StatusRange[];
  days: StatusDay[];
};

const DAY = 864e5;

export const getPublicStatus = createServerFn({ method: "GET" }).handler(async (): Promise<PublicStatus> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  const from = new Date(now - 30 * DAY).toISOString();
  const rows: { created_at: string; http_status: number | null; duration_ms: number | null }[] = [];
  // Page through the last 30 days; only three columns leave the server.
  for (let offset = 0; offset < 200_000; offset += 1000) {
    const { data, error } = await supabaseAdmin
      .from("gateway_request_logs")
      .select("created_at, http_status, duration_ms")
      .gte("created_at", from)
      .not("endpoint", "ilike", "%count_tokens%")
      .order("created_at", { ascending: true })
      .range(offset, offset + 999);
    if (error) throw new Error("Status indisponível");
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const first = await supabaseAdmin.from("gateway_request_logs").select("created_at").order("created_at", { ascending: true }).limit(1);

  const finished = rows.filter((r) => r.http_status != null);
  const isFail = (r: { http_status: number | null }) => (r.http_status ?? 0) >= 500;
  const ranges: StatusRange[] = (["24h", "7d", "30d"] as const).map((key) => {
    const span = key === "24h" ? DAY : key === "7d" ? 7 * DAY : 30 * DAY;
    const inRange = finished.filter((r) => Date.parse(r.created_at) >= now - span);
    return { key, requests: inRange.length, failures: inRange.filter(isFail).length };
  });
  const days: StatusDay[] = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(now - i * DAY).toISOString().slice(0, 10);
    const list = finished.filter((r) => r.created_at.slice(0, 10) === day);
    days.push({ day, requests: list.length, failures: list.filter(isFail).length });
  }
  const recent = finished.filter((r) => Date.parse(r.created_at) >= now - 15 * 60_000);
  const okRecent = recent.filter((r) => r.http_status === 200 && r.duration_ms != null).slice(-50);
  const last = finished.at(-1);
  return {
    since: first.data?.[0]?.created_at ?? null,
    lastAt: last?.created_at ?? null,
    latencyMs: okRecent.length ? Math.round(okRecent.reduce((s, r) => s + (r.duration_ms ?? 0), 0) / okRecent.length) : null,
    recentRequests: recent.length,
    recentFailures: recent.filter(isFail).length,
    ranges,
    days,
  };
});

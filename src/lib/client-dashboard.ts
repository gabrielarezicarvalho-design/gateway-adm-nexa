// Client-safe shapes and pure rules for the client dashboard (/minha-chave).
export type ClientKey = {
  id: string;
  name: string;
  keyPrefix: string;
  /** Full key from the encrypted vault; null for keys issued before it existed. */
  fullKey: string | null;
  planCode: string;
  planLabel: string;
  status: "active" | "revoked" | "expired" | "exhausted";
  expiresAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
  limit: number | null;
  used: number;
  daily: boolean;
  /** Current 24-hour allowance deadline and post-deadline carryover state. */
  resetsAt: string | null;
  carryover: boolean;
  totalTokens: number;
  totalRequests: number;
  models: string[];
};
export type ClientUsageDay = { day: string; tokens: number };
export type ClientModelUsage = { model: string; tokens: number; requests: number };
export type ClientCall = { at: string; input: number; output: number; cache: number; ms: number | null; model: string; status: number | null; state: string };
export type ClientDashboardData = {
  email: string;
  verified: boolean;
  name: string;
  keys: ClientKey[];
  daily: ClientUsageDay[];
  modelUsage: ClientModelUsage[];
  calls: ClientCall[];
};

/** A key is usable only when active, not expired and not out of balance. */
export function clientKeyStatus(
  k: { status: string; revoked_at: string | null; expires_at: string | null },
  remaining: number | null,
  now = Date.now(),
): ClientKey["status"] {
  if (k.status !== "active" || k.revoked_at) return "revoked";
  if (k.expires_at && Date.parse(k.expires_at) <= now) return "expired";
  if (remaining !== null && remaining <= 0) return "exhausted";
  return "active";
}

/** Fills the last `days` Brasília calendar days, missing days count as zero. */
export function fillDays(rows: readonly ClientUsageDay[], days: number, now = Date.now()): ClientUsageDay[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.day, (map.get(r.day) ?? 0) + r.tokens);
  const out: ClientUsageDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - 3 * 3600_000 - i * 864e5).toISOString().slice(0, 10);
    out.push({ day, tokens: map.get(day) ?? 0 });
  }
  return out;
}

import { supabase } from "@/integrations/supabase/client";

export interface RecordedKeyActivity {
  messages_count: number;
}

/** Count persisted responses only; cumulative rows cannot identify today's calls. */
export function recordedRequests(rows: readonly RecordedKeyActivity[]): number {
  return rows.reduce((total, row) => total + row.messages_count, 0);
}

export function compactTokens(value: number): string {
  return new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export const DAILY_TOKEN_TARGET = 5_000_000_000;

export function dailyTokenProgress(tokens: number): number {
  return Math.min(100, Math.max(0, tokens / DAILY_TOKEN_TARGET * 100));
}

export function brasiliaUsageDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export async function loadDailyTokenUsage(userId: string) {
  const { data, error } = await supabase.from("token_usage_daily").select("total_tokens")
    .eq("user_id", userId).eq("usage_date", brasiliaUsageDate(new Date())).maybeSingle();
  if (error) throw error;
  return data?.total_tokens ?? 0;
}

export async function loadActiveKeyCount(userId: string): Promise<number> {
  const { count, error } = await supabase.from("api_keys").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("status", "active")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
  if (error) throw error;
  return count ?? 0;
}
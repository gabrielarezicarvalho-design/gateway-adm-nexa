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

export async function loadActiveKeyCount(userId: string): Promise<number> {
  const { count, error } = await supabase.from("api_keys").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("status", "active")
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);
  if (error) throw error;
  return count ?? 0;
}
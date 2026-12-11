import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type LogActivity = Pick<Database["public"]["Tables"]["api_key_model_usage"]["Row"], "id" | "api_key_id" | "model" | "input_tokens" | "output_tokens" | "messages_count" | "updated_at">;

export function recentLogActivity(rows: LogActivity[]) {
  return [...rows].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}

export type RequestLog = Database["public"]["Tables"]["gateway_request_logs"]["Row"];

/** Only actual attempt logs, scoped by RLS; aggregates never masquerade as calls. */
export const gatewayLogsQuery = {
  queryKey: ["gateway-logs", "requests"],
  queryFn: async () => {
    const [activity, connections] = await Promise.all([
      supabase.from("gateway_request_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("connections").select("id,name,enabled,status,models").order("created_at"),
    ]);
    if (activity.error || connections.error) throw new Error("Não foi possível carregar os logs.");
    return { activity: activity.data ?? [], connections: connections.data ?? [] };
  },
  staleTime: 5_000,
  refetchInterval: 5_000,
};
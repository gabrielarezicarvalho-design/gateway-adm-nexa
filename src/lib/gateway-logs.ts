import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type LogActivity = Pick<Database["public"]["Tables"]["api_key_model_usage"]["Row"], "id" | "api_key_id" | "model" | "input_tokens" | "output_tokens" | "messages_count" | "updated_at">;

export function recentLogActivity(rows: LogActivity[]) {
  return [...rows].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
}

/** Existing model counters are aggregates, never individual request logs. RLS scopes every read. */
export const gatewayLogsQuery = {
  queryKey: ["gateway-logs", "model-activity"],
  queryFn: async () => {
    const [activity, keys, connections] = await Promise.all([
      supabase.from("api_key_model_usage").select("id,api_key_id,model,input_tokens,output_tokens,messages_count,updated_at").order("updated_at", { ascending: false }).limit(100),
      supabase.from("api_keys").select("id,name"),
      supabase.from("connections").select("id,name,enabled,status,models").order("created_at"),
    ]);
    if (activity.error || keys.error || connections.error) throw new Error("Não foi possível carregar os logs.");
    return { activity: recentLogActivity(activity.data ?? []), keys: keys.data ?? [], connections: connections.data ?? [] };
  },
  staleTime: 5_000,
  refetchInterval: 5_000,
};
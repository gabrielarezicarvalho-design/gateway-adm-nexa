import type { TokenUsage } from "./token-usage";

export async function recordTokenUsage(userId: string, usage: TokenUsage, keyId?: string, model?: string) {
  if (usage.total <= 0) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = keyId && model ? await supabaseAdmin.rpc("record_api_key_model_usage", {
      p_key_id: keyId, p_user_id: userId, p_input: usage.input, p_output: usage.output, p_total: usage.total, p_model: model,
    }) : keyId ? await supabaseAdmin.rpc("record_api_key_usage", {
      p_key_id: keyId, p_user_id: userId, p_input: usage.input, p_output: usage.output, p_total: usage.total,
    }) : await supabaseAdmin.rpc("record_token_usage", {
      p_user_id: userId, p_input: usage.input, p_output: usage.output, p_total: usage.total,
    });
    if (error) console.error("Token usage persistence failed", { code: error.code });
  } catch { console.error("Token usage persistence unavailable"); }
}
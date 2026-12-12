import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ClientDashboardData, ClientKey } from "./client-dashboard";
import { clientKeyStatus } from "./client-dashboard";
import { keyPlanBalance, keyPlanDailyLimit, keyPlanLabel, modelsForKeyPlan } from "./key-plans";
import { allowanceCycleState } from "./allowance-cycle";

/**
 * Client dashboard: keys the panel owner linked to the caller's *confirmed* e-mail.
 * Read-only, no key hashes, provider data or other clients' rows leave the server.
 */
export const getClientDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ClientDashboardData> => {
    const { data: auth, error: authError } = await context.supabase.auth.getUser();
    const user = auth.user;
    if (authError || !user || user.id !== context.userId) throw new Error("Sessão inválida.");
    const email = (user.email ?? "").toLowerCase();
    const verified = !!user.email_confirmed_at;
    const meta = user.user_metadata ?? {};
    const name = String(meta["display_name"] || meta["full_name"] || meta["name"] || email.split("@")[0] || "cliente");
    const empty: ClientDashboardData = { email, verified, name, keys: [], daily: [], modelUsage: [], calls: [] };
    if (!email || !verified) return empty;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: keys, error } = await supabaseAdmin.from("api_keys")
      .select("id,user_id,name,key_prefix,plan_code,status,revoked_at,expires_at,last_used_at,created_at,token_limit,allowed_models,allowance_cycle_started_at,allowance_cycle_tokens")
      .eq("client_email", email).order("created_at", { ascending: false });
    if (error) throw new Error("Não foi possível carregar suas chaves.");
    if (!keys?.length) return empty;

    const ids = keys.map((k) => k.id);
    const owners = [...new Set(keys.map((k) => k.user_id))];
    const since = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10);
    const { decryptKey } = await import("./key-vault.server");
    const { data: vault } = await supabaseAdmin.from("api_key_secrets").select("api_key_id,ciphertext").in("api_key_id", ids);
    const fullKeys = new Map<string, string>();
    for (const v of vault ?? []) { const plain = await decryptKey(v.ciphertext); if (plain) fullKeys.set(v.api_key_id, plain); }
    const [totals, daily, models, combos, logs] = await Promise.all([
      supabaseAdmin.from("api_key_usage").select("api_key_id,total_tokens,messages_count").in("api_key_id", ids),
      supabaseAdmin.from("api_key_usage_daily").select("api_key_id,usage_date,total_tokens").in("api_key_id", ids).gte("usage_date", since),
      supabaseAdmin.from("api_key_model_usage").select("api_key_id,model,total_tokens,messages_count").in("api_key_id", ids),
      supabaseAdmin.from("model_combos").select("user_id,name,enabled").in("user_id", owners),
      supabaseAdmin.from("gateway_request_logs").select("created_at,input_tokens,output_tokens,cache_read_tokens,duration_ms,model,http_status,state,endpoint")
        .in("api_key_id", ids).is("deleted_at", null).gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString())
        .not("endpoint", "ilike", "%count_tokens%").order("created_at", { ascending: false }).limit(2000),
    ]);

    const result: ClientKey[] = keys.map((k) => {
      const t = totals.data?.find((r) => r.api_key_id === k.id);
      const total = Number(t?.total_tokens ?? 0);
      const cycleLimit = keyPlanDailyLimit(k.plan_code);
      const cycle = cycleLimit === null ? null : allowanceCycleState(k.allowance_cycle_started_at, k.allowance_cycle_tokens, cycleLimit);
      const balance = keyPlanBalance(k.plan_code, k.token_limit, total, cycle?.used ?? 0);
      let allowed = modelsForKeyPlan(k.plan_code, (combos.data ?? []).filter((c) => c.user_id === k.user_id));
      if (k.allowed_models?.length) allowed = allowed.filter((m) => k.allowed_models.includes(m));
      return {
        id: k.id, name: k.name, keyPrefix: k.key_prefix, fullKey: fullKeys.get(k.id) ?? null, planCode: k.plan_code, planLabel: keyPlanLabel(k.plan_code),
        status: clientKeyStatus(k, balance.remaining), expiresAt: k.expires_at, lastUsedAt: k.last_used_at, createdAt: k.created_at,
        limit: balance.limit, used: balance.used, daily: balance.daily,
        resetsAt: cycle?.resetsAt ?? null, carryover: cycle?.carryover ?? false,
        totalTokens: total, totalRequests: Number(t?.messages_count ?? 0), models: allowed,
      };
    });

    const dayMap = new Map<string, number>();
    for (const r of daily.data ?? []) dayMap.set(r.usage_date, (dayMap.get(r.usage_date) ?? 0) + Number(r.total_tokens));
    const modelMap = new Map<string, { tokens: number; requests: number }>();
    for (const r of models.data ?? []) {
      const m = modelMap.get(r.model) ?? { tokens: 0, requests: 0 };
      m.tokens += Number(r.total_tokens); m.requests += Number(r.messages_count);
      modelMap.set(r.model, m);
    }
    return {
      email, verified, name, keys: result,
      daily: [...dayMap].map(([day, tokens]) => ({ day, tokens })),
      modelUsage: [...modelMap].map(([model, v]) => ({ model, ...v })).sort((a, b) => b.tokens - a.tokens),
      calls: (logs.data ?? []).map((r) => ({ at: r.created_at, input: Number(r.input_tokens ?? 0), output: Number(r.output_tokens ?? 0), cache: Number(r.cache_read_tokens ?? 0), ms: r.duration_ms, model: r.model, status: r.http_status, state: r.state })),
    };
  });

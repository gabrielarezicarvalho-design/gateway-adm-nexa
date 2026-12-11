import { createServerFn } from "@tanstack/react-start";
import { requirePanelAccess } from "./panel-access.functions";
import { extractConnectionModels, usesComboCatalog } from "./connection-models";
import { generateGatewayKey } from "./gateway-key";
import { tokenLimitSchema } from "./key-balance";
import { keyPlanSchema, type KeyPlanCode } from "./key-plans";
import { z } from "zod";

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator(
    (i: { name: string; scopes: string[]; rateLimit: number; expiresAt: string | null; tokenLimit?: number | null; planCode: KeyPlanCode }) => {
      if (!i.name?.trim() || i.name.length > 80) throw new Error("Nome inválido");
      return { ...i, planCode: keyPlanSchema.parse(i.planCode), tokenLimit: tokenLimitSchema.parse(i.tokenLimit ?? null) };
    },
  )
  .handler(async ({ data, context }) => {
    const key = generateGatewayKey();
    const { data: row, error } = await context.supabase.from("api_keys").insert({
      user_id: context.userId,
      name: data.name.trim(),
      key_prefix: key.slice(0, 16),
      key_hash: await sha256(key),
      scopes: data.scopes,
      rate_limit: data.rateLimit,
      expires_at: data.expiresAt,
      token_limit: data.tokenLimit,
      plan_code: data.planCode,
    }).select("id").single();
    if (error || !row) throw new Error(error?.message ?? "Não foi possível criar a chave.");
    const { storeIssuedKey } = await import("./key-vault.server");
    await storeIssuedKey(row.id, key);
    return { key };
  });

export const updateKeyPlan = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator((i: { id: string; planCode: KeyPlanCode }) => ({ id: z.string().uuid().parse(i.id), planCode: keyPlanSchema.parse(i.planCode) }))
  .handler(async ({ data, context }) => {
    const { data: key, error } = await context.supabase.from("api_keys")
      .update({ plan_code: data.planCode }).eq("id", data.id).eq("user_id", context.userId).select("id,plan_code").single();
    if (error || !key || key.plan_code !== data.planCode) throw new Error("Não foi possível salvar o plano da chave.");
    return { success: true, planCode: key.plan_code };
  });

export const updateKeyLimit = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator((i: { id: string; tokenLimit: number | null }) => ({ id: i.id, tokenLimit: tokenLimitSchema.parse(i.tokenLimit) }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("api_keys").update({ token_limit: data.tokenLimit }).eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error("Não foi possível salvar o limite.");
    return { success: true };
  });

export const resetApiKey = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const key = generateGatewayKey();
    const { error } = await context.supabase
      .from("api_keys")
      .update({ key_prefix: key.slice(0, 16), key_hash: await sha256(key), status: "active", revoked_at: null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    const { storeIssuedKey } = await import("./key-vault.server");
    await storeIssuedKey(data.id, key);
    return { key };
  });

export const fetchConnectionModels = createServerFn({ method: "POST" })
  .middleware([requirePanelAccess])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const { data: conn, error } = await context.supabase
      .from("connections")
      .select("id, name, base_url, api_key")
      .eq("id", data.id)
      .single();
    if (error || !conn) throw new Error("Conexão não encontrada");
    const url = conn.base_url.replace(/\/+$/, "") + "/models";
    let models: string[] = [];
    let status = "online";
    let message = "";
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${conn.api_key}`, "x-api-key": conn.api_key },
      });
      if (!res.ok) {
        status = "error";
        message = `O servidor respondeu ${res.status}`;
      } else {
        const json = (await res.json()) as { data?: { id?: string; owned_by?: string }[]; models?: { id?: string; name?: string; owned_by?: string }[] };
        models = extractConnectionModels(json, usesComboCatalog(conn));
      }
    } catch (e) {
      status = "offline";
      message = e instanceof Error ? e.message : "Falha de rede";
    }
    const { error: updateError } = await context.supabase
      .from("connections")
      .update({ status, last_checked_at: new Date().toISOString(), ...(status === "online" ? { models } : {}) })
      .eq("id", data.id);
    if (updateError) throw new Error(updateError.message);
    return { status, models, message };
  });

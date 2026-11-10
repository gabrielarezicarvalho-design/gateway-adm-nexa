import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { extractConnectionModels, usesComboCatalog } from "./connection-models";

function randomKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const body = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `gw_live_${body}`;
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (i: { name: string; scopes: string[]; rateLimit: number; expiresAt: string | null }) => {
      if (!i.name?.trim() || i.name.length > 80) throw new Error("Nome inválido");
      return i;
    },
  )
  .handler(async ({ data, context }) => {
    const key = randomKey();
    const { error } = await context.supabase.from("api_keys").insert({
      user_id: context.userId,
      name: data.name.trim(),
      key_prefix: key.slice(0, 16),
      key_hash: await sha256(key),
      scopes: data.scopes,
      rate_limit: data.rateLimit,
      expires_at: data.expiresAt,
    });
    if (error) throw new Error(error.message);
    return { key };
  });

export const resetApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const key = randomKey();
    const { error } = await context.supabase
      .from("api_keys")
      .update({ key_prefix: key.slice(0, 16), key_hash: await sha256(key), status: "active", revoked_at: null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { key };
  });

export const fetchConnectionModels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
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

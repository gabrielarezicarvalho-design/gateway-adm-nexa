// AES-256-GCM vault for issued client keys; the gateway still authorizes by hash only.
async function vaultKey() {
  const secret = process.env["GATEWAY_KEY_ENCRYPTION_SECRET"];
  if (!secret) throw new Error("Cofre de chaves não configurado.");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encryptKey(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await vaultKey(), new TextEncoder().encode(plain)));
  return `${b64(iv)}.${b64(ct)}`;
}

export async function decryptKey(stored: string): Promise<string | null> {
  try {
    const [iv, ct] = stored.split(".");
    const out = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv!) }, await vaultKey(), unb64(ct!));
    return new TextDecoder().decode(out);
  } catch { return null; }
}

export async function storeIssuedKey(apiKeyId: string, plain: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("api_key_secrets")
    .upsert({ api_key_id: apiKeyId, ciphertext: await encryptKey(plain), updated_at: new Date().toISOString() });
  if (error) console.error("key vault store failed", error.message);
}

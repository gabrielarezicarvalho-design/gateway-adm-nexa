/** Releases one authorized client request. Expired leases are cleaned up atomically by authorization. */
export async function releaseRequestSlot(id: string | null, keyId: string | null) {
  if (!id || !keyId) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("release_gateway_request_slot", { p_lease_id: id, p_key_id: keyId });
    if (error) console.error("Request slot release unavailable");
  } catch { console.error("Request slot release unavailable"); }
}

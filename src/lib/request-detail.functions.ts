import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePanelAccess } from "./panel-access.functions";
import { sanitizeFailure } from "./request-failure";

export const getRequestDetail = createServerFn({ method: "GET" })
  .middleware([requirePanelAccess])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: log, error } = await context.supabase.from("gateway_request_logs")
      .select("id,created_at,client_name,provider_name,model,provider_model,endpoint,http_status,upstream_status,duration_ms,state")
      .eq("id", data.id).eq("user_id", context.userId).is("deleted_at", null)
      .in("state", ["failed", "cancelled"]).maybeSingle();
    if (error) throw new Error("Não foi possível carregar a chamada.");
    if (!log) return null;
    const { data: failure, error: detailError } = await context.supabase.from("gateway_request_failures")
      .select("cause,raw_response,truncated").eq("log_id", log.id).maybeSingle();
    if (detailError) throw new Error("Não foi possível carregar os detalhes da falha.");
    return { log, failure: failure ? sanitizeFailure(failure) : null };
  });

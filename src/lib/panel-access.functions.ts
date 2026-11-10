import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isApprovedPanelRole } from "./panel-access";

export const requirePanelAccess = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ context, next }) => {
    const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    if (error || !data?.some((row) => isApprovedPanelRole(row.role))) {
      throw new Error("Acesso ao painel não autorizado.");
    }
    return next();
  });

export const checkPanelAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
    return { allowed: !error && !!data?.some((row) => isApprovedPanelRole(row.role)) };
  });
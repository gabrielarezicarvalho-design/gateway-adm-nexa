import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canOpenHomePanel, isApprovedPanelRole } from "./panel-access";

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

export const checkHomePanelAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Revalidate identity; neither email nor roles are accepted from the caller.
    const { data: identity, error: identityError } = await context.supabase.auth.getUser();
    if (identityError || identity.user?.id !== context.userId) return { allowed: false };
    const { data, error } = await context.supabase.from("user_roles")
      .select("role").eq("user_id", context.userId);
    return { allowed: !error && canOpenHomePanel(identity.user.email, data?.map((row) => row.role) ?? []) };
  });
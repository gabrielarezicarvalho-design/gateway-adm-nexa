export type PanelRole = "admin" | "user";

export function isApprovedPanelRole(role: unknown): role is PanelRole {
  return role === "admin";
}

// Only call with the identity verified by the server, never browser metadata.
export function canOpenHomePanel(email: unknown, roles: readonly unknown[]): boolean {
  return email === "suporte@nexapro.site" && roles.some(isApprovedPanelRole);
}
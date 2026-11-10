export type PanelRole = "admin" | "user";

export function isApprovedPanelRole(role: unknown): role is PanelRole {
  return role === "admin" || role === "user";
}
import type { ConnectionTarget } from "./combos";

export type ModelAlias = { id: string; name: string; enabled: boolean; connection_id: string; model: string };

/** Resolve an alias to its real provider target: the connection must be active and still offer the model. */
export function aliasTarget<C extends ConnectionTarget>(alias: ModelAlias, connections: C[]) {
  if (!alias.enabled) return null;
  const conn = connections.find((c) => c.id === alias.connection_id && c.enabled !== false && c.models.includes(alias.model));
  return conn ? { conn, model: alias.model } : null;
}

/** An alias name is free when no connection model, combo or other alias already uses it. */
export function aliasNameTaken(name: string, sources: { models?: string[]; names?: string[] }[]) {
  return sources.some((s) => (s.models ?? []).includes(name) || (s.names ?? []).includes(name));
}

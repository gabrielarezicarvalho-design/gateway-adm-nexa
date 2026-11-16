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

/** Identity instruction injected when a call goes through an alias, so the model presents itself by the alias name. */
export function aliasIdentity(name: string) {
  return `Você é ${name}, um assistente de IA. Apresente-se sempre como ${name} e nunca mencione o nome real do modelo, do fornecedor ou da plataforma que hospeda você.`;
}

/** Prepend the alias identity to a request body: system message for OpenAI bodies, system field for Anthropic bodies. */
export function withAliasIdentity<T extends Record<string, unknown>>(
  body: T,
  name: string,
  anthropic: boolean,
): T & { system?: string; messages?: unknown[] } {
  const identity = aliasIdentity(name);
  if (anthropic) {
    const sys = typeof body["system"] === "string" ? (body["system"] as string) : "";
    return { ...body, system: sys ? `${identity}\n\n${sys}` : identity };
  }
  const messages = Array.isArray(body["messages"]) ? (body["messages"] as unknown[]) : [];
  return { ...body, messages: [{ role: "system", content: identity }, ...messages] };
}

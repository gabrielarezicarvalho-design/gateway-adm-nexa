export type ComboMember = { connection_id: string; model: string };
export type Combo = { id: string; name: string; enabled: boolean; members: unknown };
export type ConnectionTarget = { id: string; base_url: string; api_key: string; models: string[]; enabled?: boolean };

export function comboMembers(raw: unknown): ComboMember[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((m): m is ComboMember => !!m && typeof m === "object" && typeof (m as ComboMember).connection_id === "string" && typeof (m as ComboMember).model === "string");
}

/** Ordered, still-valid targets of a combo: members whose connection is active and still offers the model. */
export function comboTargets<C extends ConnectionTarget>(combo: Combo, connections: C[]) {
  if (!combo.enabled) return [];
  return comboMembers(combo.members).flatMap((m) => {
    const conn = connections.find((c) => c.id === m.connection_id && c.enabled !== false && c.models.includes(m.model));
    return conn ? [{ conn, model: m.model }] : [];
  });
}

/** Rotation: start at member `cursor % n`, keeping the rest in saved order as fallback. Clients resend full history, so context survives the switch. */
export function rotateTargets<T>(targets: T[], cursor: number) {
  if (targets.length < 2) return targets;
  const start = ((cursor % targets.length) + targets.length) % targets.length;
  return [...targets.slice(start), ...targets.slice(0, start)];
}

/** Any failure before the reply starts (network, redirect or non-2xx) moves to the next member. */
export function shouldFallback(status: number) {
  return status < 200 || status >= 300;
}

/** A combo member that has not started replying within this window is skipped for the next member. */
export const COMBO_MEMBER_TIMEOUT_MS = 90_000;

/** After a timeout, prefer the owner's saved Economy member without adding or retrying targets. */
export function prioritizeTimeoutReserve<T extends { model: string }>(remaining: T[]): T[] {
  const index = remaining.findIndex((target) => target.model === "claude-nexa-economy");
  const reserve = remaining[index];
  return index > 0 && reserve
    ? [reserve, ...remaining.slice(0, index), ...remaining.slice(index + 1)]
    : remaining;
}

/** Client keys only see combo names in /models; real provider models stay hidden. */
export function clientModelList(combos: { name: string; enabled: boolean }[], allowedModels: string[]) {
  const names = [...new Set(combos.filter((c) => c.enabled).map((c) => c.name))];
  return allowedModels.length ? names.filter((n) => allowedModels.includes(n)) : names;
}

/** Only enabled owner-defined combos are callable by client keys. */
export function clientCombo<C extends { name: string; enabled: boolean }>(combos: C[], model: string) {
  return combos.find((c) => c.enabled && c.name === model) ?? null;
}

/** Shared OpenAI/Anthropic discovery envelope; unknown model release dates use the epoch. */
export function clientModelCatalog(combos: { name: string; enabled: boolean }[], allowedModels: string[]) {
  const names = clientModelList(combos, allowedModels);
  return {
    object: "list",
    data: names.map((id) => ({
      id, object: "model", type: "model", display_name: id,
      created: 0, created_at: "1970-01-01T00:00:00Z", owned_by: "tokens",
    })),
    has_more: false,
    first_id: names[0] ?? null,
    last_id: names.at(-1) ?? null,
  };
}

export interface ModelUsage {
  model: string;
  total_tokens: number;
  messages_count: number;
}

/** Most used means most recorded responses; token count breaks ties. */
export function rankKeyModels<T extends ModelUsage>(models: readonly T[]): T[] {
  return [...models].sort((a, b) => b.messages_count - a.messages_count || b.total_tokens - a.total_tokens || a.model.localeCompare(b.model));
}

export function remainingKeyTokens(limit: number | null, used: number): number | null {
  return limit === null ? null : Math.max(0, limit - used);
}
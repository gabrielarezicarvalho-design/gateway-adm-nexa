type ObjectValue = Record<string, unknown>;

const object = (value: unknown): ObjectValue | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as ObjectValue : null;

/**
 * Native Anthropic prompt caching only. Existing breakpoints keep their positions;
 * automatic caching is added only when the client supplied no cache configuration.
 */
export function withHourlyPromptCache<T extends ObjectValue>(body: T): { body: T; changed: boolean } {
  let result: ObjectValue = { ...body };
  let changed = false;
  let configured = false;

  const upgrade = (value: unknown): unknown => {
    const item = object(value);
    if (!item) return value;
    const control = object(item["cache_control"]);
    if (!control) return value;
    configured = true;
    if (control["type"] !== "ephemeral" || control["ttl"] === "1h") return value;
    changed = true;
    return { ...item, cache_control: { ...control, ttl: "1h" } };
  };

  const topLevel = object(body["cache_control"]);
  if (topLevel) {
    configured = true;
    if (topLevel["type"] === "ephemeral" && topLevel["ttl"] !== "1h") {
      result["cache_control"] = { ...topLevel, ttl: "1h" };
      changed = true;
    }
  }

  if (Array.isArray(body["system"])) result["system"] = body["system"].map(upgrade);
  if (Array.isArray(body["tools"])) result["tools"] = body["tools"].map(upgrade);
  if (Array.isArray(body["messages"])) {
    result["messages"] = body["messages"].map((value) => {
      const message = object(value);
      if (!message || !Array.isArray(message["content"])) return upgrade(value);
      const upgradedMessage = upgrade(message) as ObjectValue;
      return { ...upgradedMessage, content: message["content"].map(upgrade) };
    });
  }

  if (!configured) {
    result["cache_control"] = { type: "ephemeral", ttl: "1h" };
    changed = true;
  }
  return { body: result as T, changed };
}

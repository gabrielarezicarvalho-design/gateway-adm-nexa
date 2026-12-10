/** Changes only catalog presentation, never provider or fallback member order. */
export function orderModelDisplay<T>(items: readonly T[], nameOf: (item: T) => string): T[] {
  const ordered = [...items];
  const normalize = (item: T) => nameOf(item).trim().toLowerCase().replace(/[._]/g, "-").split("/").pop();
  const opusIndex = ordered.findIndex((item) => normalize(item) === "claude-opus-5-5");
  const fableIndex = ordered.findIndex((item) => normalize(item) === "claude-fable-5-2");
  if (opusIndex > fableIndex && fableIndex >= 0) {
    const opus = ordered[opusIndex];
    const fable = ordered[fableIndex];
    if (opus !== undefined && fable !== undefined) {
      ordered[fableIndex] = opus;
      ordered[opusIndex] = fable;
    }
  }
  return ordered;
}
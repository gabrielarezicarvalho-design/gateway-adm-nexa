import { orderModelDisplay } from "./model-display-order";

export type ClientApplication = "claude" | "codex";

/** Classifies only the already-authorized combo names; never expands key access. */
export function filterClientModels(models: readonly string[], application: ClientApplication): string[] {
  const family = application === "claude" ? /^claude(?:[-._/]|$)/i : /^gpt(?:[-._/]|$)/i;
  return orderModelDisplay(models.filter((name) => family.test(name.trim())), (name) => name);
}

/** A selection from the other application must never reach examples or API tests. */
export function selectClientModel(models: readonly string[], selected: string): string {
  return models.includes(selected) ? selected : models[0] ?? "";
}
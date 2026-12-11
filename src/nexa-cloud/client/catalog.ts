import type { ClientKey } from "@/lib/client-dashboard";
import { orderModelDisplay } from "@/lib/model-display-order";

export function keyModels(key: ClientKey | undefined): string[] {
  if (!key || key.status !== "active") return [];
  return orderModelDisplay([...new Set(key.models)], (id) => id);
}

export function modelFamily(id: string): "claude" | "gpt" | "other" {
  if (/claude/i.test(id)) return "claude";
  if (/gpt|openai/i.test(id)) return "gpt";
  return "other";
}

export function modelTitle(id: string): string {
  return id.replace(/^claude-/i, "Claude ").replace(/^gpt-/i, "GPT ").replace(/-/g, " ");
}
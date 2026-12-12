import { describe, expect, it } from "vitest";
import { comboTargets, shouldFallback } from "@/lib/combos";

const conns = [
  { id: "a", base_url: "https://a", api_key: "k", models: ["claude-opus-5-5"], enabled: true },
  { id: "f", base_url: "https://f", api_key: "k", models: ["deepseek"], enabled: true },
  { id: "off", base_url: "https://o", api_key: "k", models: ["x"], enabled: false },
];
const combo = (members: unknown, enabled = true) => ({ id: "c", name: "auto", enabled, members });

describe("combos", () => {
  it("tries members in the order the owner set", () => {
    const t = comboTargets(combo([{ connection_id: "f", model: "deepseek" }, { connection_id: "a", model: "claude-opus-5-5" }]), conns);
    expect(t.map((x) => x.model)).toEqual(["deepseek", "claude-opus-5-5"]);
  });
  it("skips members whose connection is off or no longer offers the model", () => {
    const t = comboTargets(combo([{ connection_id: "off", model: "x" }, { connection_id: "a", model: "gone" }, { connection_id: "a", model: "claude-opus-5-5" }]), conns);
    expect(t.map((x) => x.model)).toEqual(["claude-opus-5-5"]);
  });
  it("a disabled combo has no targets", () => {
    expect(comboTargets(combo([{ connection_id: "a", model: "claude-opus-5-5" }], false), conns)).toEqual([]);
  });
  it("falls back on any non-2xx status", () => {
    expect([400, 404, 429, 500, 503].every(shouldFallback)).toBe(true);
    expect(shouldFallback(200)).toBe(false);
  });
});

import { clientCombo, clientModelCatalog, clientModelList, COMBO_MEMBER_TIMEOUT_MS } from "@/lib/combos";
describe("client model list", () => {
  it("shows only enabled combo names", () => {
    expect(clientModelList([{ name: "Nexapro", enabled: true }, { name: "off", enabled: false }], [])).toEqual(["Nexapro"]);
  });
  it("respects key model restrictions", () => {
    expect(clientModelList([{ name: "Nexapro", enabled: true }, { name: "B", enabled: true }], ["B"])).toEqual(["B"]);
  });
  it("skips slow members after 90 seconds", () => { expect(COMBO_MEMBER_TIMEOUT_MS).toBe(90000); });
  it("refuses provider model names for clients", () => {
    expect(clientCombo([{ name: "Nexapro", enabled: true }], "claude-opus-5-5")).toBeNull();
  });
  it("accepts only enabled combo names for clients", () => {
    expect(clientCombo([{ name: "Nexapro", enabled: true }], "Nexapro")?.name).toBe("Nexapro");
    expect(clientCombo([{ name: "off", enabled: false }], "off")).toBeNull();
  });
  it("publishes combo discovery in both Anthropic and OpenAI formats", () => {
    const catalog = clientModelCatalog([{ name: "Nexapro", enabled: true }], []);
    expect(catalog).toEqual({ object: "list", data: [{ id: "Nexapro", object: "model", type: "model", display_name: "Nexapro", created: 0, created_at: "1970-01-01T00:00:00Z", owned_by: "tokens" }], has_more: false, first_id: "Nexapro", last_id: "Nexapro" });
  });
  it("keeps discovery empty for disabled and unauthorized combos", () => {
    expect(clientModelCatalog([{ name: "off", enabled: false }, { name: "restricted", enabled: true }], ["Nexapro"]).data).toEqual([]);
    expect(clientModelCatalog([], [])).toMatchObject({ has_more: false, first_id: null, last_id: null });
  });
});

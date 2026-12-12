import { describe, expect, it } from "vitest";
import { keyModels } from "@/nexa-cloud/client/catalog";
import type { ClientKey } from "@/lib/client-dashboard";

const max: ClientKey = {
  id: "max", name: "Cliente Max", keyPrefix: "sk-nx-", fullKey: null, planCode: "cc_monthly_max", planLabel: "Max", status: "active",
  expiresAt: null, lastUsedAt: null, createdAt: "2026-12-11T18:00:00Z", limit: 25_000_000, used: 0, daily: true,
  resetsAt: "2026-12-12T18:00:00Z", carryover: false,
  totalTokens: 0, totalRequests: 0, models: ["claude-opus-5-5", "claude-fable-5-1"],
};
describe("catálogo individual no painel do cliente", () => {
  it("selecionar Max não inclui Fable 5.2 de outra chave", () => {
    const teams = { ...max, id: "teams", models: ["claude-fable-5-2"] };
    expect(keyModels(max)).toEqual(["claude-opus-5-5", "claude-fable-5-1"]);
    expect(keyModels(teams)).toEqual(["claude-fable-5-2"]);
  });
  it("chave revogada não oferece modelos para configuração", () => {
    expect(keyModels({ ...max, status: "revoked" })).toEqual([]);
    expect(keyModels(undefined)).toEqual([]);
  });
  it("mantém Opus 5.5 antes de Fable 5.2 sem repetir modelos", () => {
    expect(keyModels({ ...max, models: ["claude-fable-5-2", "claude-opus-5-5", "claude-opus-5-5"] })).toEqual(["claude-opus-5-5", "claude-fable-5-2"]);
  });
});
import { modelPrice } from "@/nexa-cloud/client/model-prices";
describe("model prices", () => {
  it("uses official list prices per million tokens", () => {
    expect(modelPrice("claude-opus-5-5")).toEqual({ input: 4, output: 20 });
    expect(modelPrice("gpt-6-luna")).toEqual({ input: 0.1, output: 0.5 });
    expect(modelPrice("desconhecido")).toBeNull();
  });
});

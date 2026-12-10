import { describe, expect, it } from "vitest";
import { rankKeyModels, remainingKeyTokens } from "@/lib/key-statistics";

describe("estatísticas da chave", () => {
  it("seleciona o modelo mais utilizado pela quantidade de respostas", () => {
    expect(rankKeyModels([
      { model: "claude-opus-5-5", messages_count: 2, total_tokens: 1000 },
      { model: "gpt-5", messages_count: 3, total_tokens: 100 },
    ])[0]?.model).toBe("gpt-5");
  });
  it("não inventa modelo quando não existe histórico", () => {
    expect(rankKeyModels([])).toEqual([]);
  });
  it("mostra o restante do pacote sem saldo negativo", () => {
    expect(remainingKeyTokens(30_000_000, 2_000_000)).toBe(28_000_000);
    expect(remainingKeyTokens(1000, 1200)).toBe(0);
  });
  it("preserva chaves sem limite", () => {
    expect(remainingKeyTokens(null, 200)).toBeNull();
  });
});
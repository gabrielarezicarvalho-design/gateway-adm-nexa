import { describe, expect, it } from "vitest";
import { tokenLimitSchema, keyBalanceSchema } from "@/lib/key-balance";
import { gatewayOperation } from "@/lib/gateway-validation";

describe("saldo individual da chave", () => {
  it("aceita limite definido pela administração de 1000 tokens", () => {
    expect(tokenLimitSchema.parse(1000)).toBe(1000);
  });
  it("recusa limites negativos ou fracionários", () => {
    expect(tokenLimitSchema.safeParse(-1).success).toBe(false);
    expect(tokenLimitSchema.safeParse(1.5).success).toBe(false);
  });
  it("saldo usa a permissão de consulta, não dispara inferência", () => {
    expect(gatewayOperation("v1/usage", "GET")).toEqual({ scope: "models", upstream: "", needsMessages: false });
    expect(gatewayOperation("v1/usage", "POST")).toBeNull();
  });
  it("não aceita consumo sem o saldo próprio da chave", () => {
    expect(keyBalanceSchema.safeParse({ total_tokens: 1000 }).success).toBe(false);
  });
  it("preserva a franquia diária e o histórico acumulado como valores distintos", () => {
    const balance = keyBalanceSchema.parse({ plan_code: "cc_monthly_max", balance_period: "daily", daily_total_tokens: 3_000_000, resets_at: "2026-12-11T03:00:00Z", token_limit: 25_000_000, total_tokens: 40_000_000, input_tokens: 39_000_000, output_tokens: 1_000_000, remaining_tokens: 22_000_000, messages_count: 10, expires_at: null, last_used_at: null, started_at: null, checked_at: "2026-12-10T22:00:00Z" });
    expect(balance.daily_total_tokens).toBe(3_000_000);
    expect(balance.total_tokens).toBe(40_000_000);
    expect(balance.remaining_tokens).toBe(22_000_000);
    expect(balance.resets_at).toBe("2026-12-11T03:00:00Z");
  });
});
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
});
import { describe, expect, it } from "vitest";
import { clientKeyStatus, fillDays } from "@/lib/client-dashboard";

const base = { status: "active", revoked_at: null, expires_at: null };
describe("painel do cliente", () => {
  it("chave revogada, vencida ou sem saldo não aparece como ativa", () => {
    expect(clientKeyStatus(base, null)).toBe("active");
    expect(clientKeyStatus({ ...base, status: "revoked" }, 10)).toBe("revoked");
    expect(clientKeyStatus({ ...base, expires_at: "2020-01-01T00:00:00Z" }, 10)).toBe("expired");
    expect(clientKeyStatus(base, 0)).toBe("exhausted");
  });
  it("dias sem consumo contam como zero", () => {
    const now = Date.parse("2026-12-11T15:00:00Z");
    expect(fillDays([{ day: "2026-12-11", tokens: 5 }], 3, now)).toEqual([
      { day: "2026-12-09", tokens: 0 }, { day: "2026-12-10", tokens: 0 }, { day: "2026-12-11", tokens: 5 },
    ]);
  });
});

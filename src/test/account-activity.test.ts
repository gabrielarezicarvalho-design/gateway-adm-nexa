import { describe, expect, it, vi } from "vitest";
import { brasiliaUsageDate, DAILY_TOKEN_TARGET, dailyTokenProgress, loadActiveKeyCount, recordedRequests } from "@/lib/account-activity";

const query = vi.hoisted(() => ({ select: vi.fn(), eq: vi.fn(), or: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => query } }));

describe("chamadas registradas da conta", () => {
  it("soma todas as chamadas registradas, não apenas a quantidade de chaves", () => {
    expect(recordedRequests([{ messages_count: 59 }, { messages_count: 97 }, { messages_count: 25 }])).toBe(181);
  });
  it("retorna zero quando nenhuma chamada foi registrada", () => {
    expect(recordedRequests([])).toBe(0);
  });
  it("lê a quantidade exata de chaves ativas não vencidas apenas da conta", async () => {
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.or.mockResolvedValue({ count: 8, error: null });
    expect(await loadActiveKeyCount("conta-do-dono")).toBe(8);
    expect(query.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(query.eq).toHaveBeenCalledWith("user_id", "conta-do-dono");
    expect(query.eq).toHaveBeenCalledWith("status", "active");
    expect(query.or).toHaveBeenCalledWith(expect.stringMatching(/^expires_at\.is\.null,expires_at\.gt\./));
  });
});

describe("indicador de tokens de hoje", () => {
  it("só completa o círculo ao atingir 5 bilhões de tokens no dia", () => {
    expect(DAILY_TOKEN_TARGET).toBe(5_000_000_000);
    expect(dailyTokenProgress(2_500_000_000)).toBe(50);
    expect(dailyTokenProgress(4_999_999_999)).toBeLessThan(100);
    expect(dailyTokenProgress(5_000_000_000)).toBe(100);
    expect(dailyTokenProgress(6_000_000_000)).toBe(100);
    expect(dailyTokenProgress(0)).toBe(0);
  });
  it("vira o dia à meia-noite de Brasília e não à meia-noite UTC", () => {
    expect(brasiliaUsageDate(new Date("2026-12-11T02:59:59Z"))).toBe("2026-12-10");
    expect(brasiliaUsageDate(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
  });
});
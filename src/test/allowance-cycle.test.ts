import { describe, expect, it } from "vitest";
import { allowanceCycleState } from "@/lib/allowance-cycle";
import { translateDynamic } from "@/nexa-cloud/lib/i18n-patterns";

const START = "2026-12-16T01:00:00.000Z"; // terça, 22h em Brasília
const RESET = "2026-12-17T01:00:00.000Z"; // quarta, 22h em Brasília
const LIMIT = 15_000_000;

describe("Ciclo de franquia de 24 horas", () => {
  it("quem esgota antes das 24 horas espera até o horário original", () => {
    const state = allowanceCycleState(START, LIMIT, LIMIT, Date.parse(RESET) - 1);
    expect(state.remaining).toBe(0);
    expect(state.used).toBe(LIMIT);
    expect(state.resetsAt).toBe(RESET);
    expect(state.carryover).toBe(false);
  });

  it("a franquia esgotada volta no horário original, sem depender da meia-noite", () => {
    const state = allowanceCycleState(START, LIMIT, LIMIT, Date.parse(RESET));
    expect(state.startedAt).toBe(RESET);
    expect(state.used).toBe(0);
    expect(state.remaining).toBe(LIMIT);
    expect(state.resetsAt).toBe("2026-12-18T01:00:00.000Z");
  });

  it("quem usou 5 milhões de 15 continua com 10 depois das 24 horas, sem acúmulo", () => {
    const state = allowanceCycleState(START, 5_000_000, LIMIT, Date.parse(RESET) + 6 * 3_600_000);
    expect(state.startedAt).toBe(START);
    expect(state.used).toBe(5_000_000);
    expect(state.remaining).toBe(10_000_000);
    expect(state.carryover).toBe(true);
  });

  it("esgotar os 10 milhões restantes depois do prazo libera 15 milhões imediatamente", () => {
    const state = allowanceCycleState(START, LIMIT, LIMIT, Date.parse(RESET) + 6 * 3_600_000);
    expect(state.startedAt).toBe(RESET);
    expect(state.used).toBe(0);
    expect(state.remaining).toBe(LIMIT);
  });

  it("traduz o limite e o saldo do ciclo sem mudar os números", () => {
    expect(translateDynamic("25 milhões de tokens por ciclo de 24 horas")).toBe("25 million tokens per 24-hour cycle");
    expect(translateDynamic("20.000.000 tokens restantes no ciclo")).toBe("20.000.000 tokens remaining in this cycle");
  });
});

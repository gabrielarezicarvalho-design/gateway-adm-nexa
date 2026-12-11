import { describe, expect, it } from "vitest";
import { availability, barState, liveState } from "@/lib/status-rules";

describe("status público", () => {
  it("disponibilidade conta só erros do servidor sobre pedidos concluídos", () => {
    expect(availability(200, 2)).toBe(99);
    expect(availability(0, 0)).toBeNull();
  });
  it("cor do dia", () => {
    expect(barState(0, 0)).toBe("none");
    expect(barState(100, 5)).toBe("ok");
    expect(barState(100, 20)).toBe("partial");
    expect(barState(100, 60)).toBe("fail");
  });
  it("estado ao vivo", () => {
    expect(liveState(0, 0)).toBe("wait");
    expect(liveState(5, 5)).toBe("down");
    expect(liveState(5, 1)).toBe("up");
  });
});

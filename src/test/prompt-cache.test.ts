import { describe, expect, it } from "vitest";
import { withHourlyPromptCache } from "@/lib/prompt-cache";

describe("cache de contexto Claude de 1 hora", () => {
  it("adiciona cache automático de 1 hora quando o cliente não configurou cache", () => {
    const body = { model: "claude-opus-5-5", stream: false, messages: [{ role: "user", content: "Oi" }] };
    expect(withHourlyPromptCache(body)).toEqual({
      body: { ...body, cache_control: { type: "ephemeral", ttl: "1h" } },
      changed: true,
    });
  });

  it("amplia a configuração automática existente para 1 hora", () => {
    const result = withHourlyPromptCache({ cache_control: { type: "ephemeral" }, messages: [] });
    expect(result.body["cache_control"]).toEqual({ type: "ephemeral", ttl: "1h" });
    expect(result.changed).toBe(true);
  });

  it("amplia os pontos existentes sem acrescentar outro ponto automático", () => {
    const body = {
      system: [{ type: "text", text: "Regras", cache_control: { type: "ephemeral" } }],
      tools: [{ name: "ler", cache_control: { type: "ephemeral", ttl: "5m" } }],
      messages: [{ role: "user", content: [{ type: "text", text: "Contexto", cache_control: { type: "ephemeral" } }] }],
    };
    const result = withHourlyPromptCache(body);
    expect(result.body).not.toHaveProperty("cache_control");
    expect(result.body).toMatchObject({
      system: [{ cache_control: { type: "ephemeral", ttl: "1h" } }],
      tools: [{ cache_control: { type: "ephemeral", ttl: "1h" } }],
      messages: [{ content: [{ cache_control: { type: "ephemeral", ttl: "1h" } }] }],
    });
    expect(result.changed).toBe(true);
  });

  it("não altera uma configuração que já tem duração de 1 hora", () => {
    const body = { cache_control: { type: "ephemeral", ttl: "1h" }, messages: [{ role: "user", content: "Oi" }] };
    expect(withHourlyPromptCache(body)).toEqual({ body, changed: false });
  });

  it("preserva configurações desconhecidas sem acrescentar cache automático", () => {
    const body = { cache_control: { type: "custom" }, messages: [{ role: "user", content: "Oi" }] };
    expect(withHourlyPromptCache(body)).toEqual({ body, changed: false });
  });
});

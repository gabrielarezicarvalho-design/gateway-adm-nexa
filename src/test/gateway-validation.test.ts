import { describe, expect, it } from "vitest";
import { GATEWAY_BASE_URL, GATEWAY_ORIGIN, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { availableModels, gatewayBodySchema, gatewayOperation } from "@/lib/gateway-validation";

describe("gateway dos clientes", () => {
  it("usa o domínio próprio solicitado", () => {
    expect(GATEWAY_ORIGIN).toBe("https://painel.tokens-token.com");
    expect(GATEWAY_BASE_URL).toBe("https://painel.tokens-token.com/api/public");
    expect(OPENAI_BASE_URL).toBe("https://painel.tokens-token.com/api/public/v1");
  });
  it("encaminha o protocolo Claude sem perder ferramentas", () => {
    expect(gatewayOperation("v1/messages", "POST")?.upstream).toBe("/messages");
    expect(gatewayOperation("v1/messages/count_tokens", "POST")?.scope).toBe("chat");
    const body = { model: "claude-sonnet-5", messages: [{ role: "user", content: "Oi" }], tools: [{ name: "read" }], max_tokens: 100 };
    expect(gatewayBodySchema.parse(body)).toEqual(body);
  });
  it("não expõe caminhos arbitrários do provedor", () => {
    expect(gatewayOperation("v1/admin", "POST")).toBeNull();
    expect(gatewayOperation("v1/messages", "GET")).toBeNull();
  });
  it("restringe a lista aos modelos permitidos", () => {
    expect(availableModels([{ models: ["a", "b"] }, { models: ["b", "c"] }], ["b"])).toEqual(["b"]);
  });
});
import { describe, expect, it } from "vitest";
import { GATEWAY_BASE_URL, GATEWAY_ORIGIN, OPENAI_BASE_URL } from "@/lib/gateway-config";
import { availableModels, gatewayBodySchema, gatewayOperation, responsesBodySchema } from "@/lib/gateway-validation";
import { generateGatewayKey, isGatewayKey } from "@/lib/gateway-key";

describe("gateway dos clientes", () => {
  it("emite novas chaves com o prefixo sk-nx- e 24 bytes aleatórios", () => {
    const key = generateGatewayKey();
    expect(key).toMatch(/^sk-nx-[a-f0-9]{48}$/);
    expect(isGatewayKey(key)).toBe(true);
    expect(generateGatewayKey()).not.toBe(key);
  });
  it("mantém compatibilidade com chaves antigas sem aceitar formatos incompletos", () => {
    expect(isGatewayKey(`gw_live_${"a".repeat(48)}`)).toBe(true);
    expect(isGatewayKey("sk-nx-")).toBe(false);
    expect(isGatewayKey(`sk-nx-${"a".repeat(47)}`)).toBe(false);
    expect(isGatewayKey(`other-${"a".repeat(48)}`)).toBe(false);
  });
  it("usa o domínio próprio solicitado", () => {
    expect(GATEWAY_ORIGIN).toBe("https://tokenspro.site");
    expect(GATEWAY_BASE_URL).toBe("https://tokenspro.site/api/public");
    expect(OPENAI_BASE_URL).toBe("https://tokenspro.site/api/public/v1");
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
  it("aceita Responses para o Codex sem transformar chamadas de ferramentas", () => {
    expect(gatewayOperation("v1/responses", "POST")).toEqual({ scope: "chat", upstream: "/responses", needsMessages: false });
    const body = { model: "gpt-6-astra", input: [{ type: "function_call_output", call_id: "call-a", output: "arquivo lido" }], tools: [{ type: "function", name: "read_file", parameters: { type: "object" } }], stream: true };
    expect(responsesBodySchema.parse(body)).toEqual(body);
  });
  it("recusa Responses sem entrada ou referência e entradas malformadas", () => {
    expect(responsesBodySchema.safeParse({ model: "gpt-6-astra" }).success).toBe(false);
    expect(responsesBodySchema.safeParse({ model: "gpt-6-astra", input: 42 }).success).toBe(false);
    expect(responsesBodySchema.safeParse({ model: "gpt-6-astra", input: ["invalid"] }).success).toBe(false);
    expect(responsesBodySchema.safeParse({ model: "gpt-6-astra", previous_response_id: "resp-a" }).success).toBe(true);
  });
  it("restringe a lista aos modelos permitidos", () => {
    expect(availableModels([{ models: ["a", "b"] }, { models: ["b", "c"] }], ["b"])).toEqual(["b"]);
  });
});
import { describe, expect, it } from "vitest";
import { buildClientMessage } from "@/components/gateway/KeysSection";
import { GATEWAY_BASE_URL, GATEWAY_ORIGIN } from "@/lib/gateway-config";

const KEY = "sk-nx-test-key";

describe("mensagem entregue ao cliente", () => {
  it("usa a base URL atual do gateway", () => {
    const message = buildClientMessage(KEY);
    expect(message).toContain(`🌐 URL Base: ${GATEWAY_BASE_URL}`);
    expect(message).not.toContain("cloudnexapro.site");
  });

  it("usa o endereço do nosso site para consultar consumo", () => {
    const message = buildClientMessage(KEY);
    expect(message).toContain(`📊 Consultar Consumo: ${GATEWAY_ORIGIN}`);
    expect(message).not.toContain("apirevenda.site");
  });

  it("mantém a chave gerada na mensagem", () => {
    expect(buildClientMessage(KEY)).toContain(`🔑 API Key: ${KEY}`);
  });
});

import { describe, expect, it } from "vitest";
import { comboTargets, prioritizeTimeoutReserve } from "@/lib/combos";
import { publicComboBody, publicComboEnvelope } from "@/lib/combo-response";

describe("reserva do combo", () => {
  it("prioriza somente o membro claude-nexa-economy ainda não tentado", () => {
    const targets = [{ model: "plus" }, { model: "claude-nexa-economy" }, { model: "ultra" }];
    expect(prioritizeTimeoutReserve(targets).map((target) => target.model)).toEqual(["claude-nexa-economy", "plus", "ultra"]);
    expect(targets.map((target) => target.model)).toEqual(["plus", "claude-nexa-economy", "ultra"]);
  });
  it("não inventa uma reserva fora dos membros salvos ou de uma conexão ativa", () => {
    const targets = comboTargets({ id: "a", name: "claude-opus-5-5", enabled: true, members: [{ connection_id: "active", model: "plus" }, { connection_id: "disabled", model: "claude-nexa-economy" }] }, [
      { id: "active", base_url: "https://example.invalid", api_key: "test", models: ["plus", "claude-nexa-economy"] },
      { id: "disabled", enabled: false, base_url: "https://example.invalid", api_key: "test", models: ["claude-nexa-economy"] },
    ]);
    expect(prioritizeTimeoutReserve(targets).map((target) => target.model)).toEqual(["plus"]);
  });
  it("oculta o modelo no envelope Claude sem mudar conteúdo ou argumentos", () => {
    const content = [{ type: "tool_use", input: { model: "claude-nexa-economy" } }];
    expect(publicComboEnvelope({ model: "claude-nexa-economy", content }, "claude-opus-5-5")).toEqual({ model: "claude-opus-5-5", content });
  });
  it("preserva eventos Responses e ferramentas em chunks fragmentados", async () => {
    const raw = 'event: response.created\r\ndata: {"type":"response.created","response":{"model":"claude-nexa-economy","id":"resp-a"}}\r\n\r\nevent: response.function_call_arguments.delta\r\ndata: {"type":"response.function_call_arguments.delta","delta":"{\\"model\\":\\"claude-nexa-economy\\"}"}\r\n\r\ndata: [DONE]\r\n\r\n';
    const bytes = new TextEncoder().encode(raw);
    const stream = new ReadableStream<Uint8Array>({ start(controller) {
      for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
      controller.close();
    } });
    const text = await new Response(publicComboBody(stream, true, "gpt-6-astra")).text();
    expect(text).toContain('"response":{"model":"gpt-6-astra","id":"resp-a"}');
    expect(text).toContain('"delta":"{\\"model\\":\\"claude-nexa-economy\\"}"');
    expect(text).toContain("event: response.function_call_arguments.delta");
    expect(text).toContain("[DONE]");
  });
  it("oculta o modelo de message_start no streaming Claude", async () => {
    const raw = 'event: message_start\ndata: {"type":"message_start","message":{"model":"claude-nexa-economy","usage":{"input_tokens":9}}}\n\nevent: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Olá"}}\n\n';
    const text = await new Response(publicComboBody(new Response(raw).body ?? new ReadableStream(), true, "claude-opus-5-5")).text();
    expect(text).not.toContain("claude-nexa-economy");
    expect(text).toContain('"model":"claude-opus-5-5"');
    expect(text).toContain('"input_tokens":9');
    expect(text).toContain('"text":"Olá"');
  });
});
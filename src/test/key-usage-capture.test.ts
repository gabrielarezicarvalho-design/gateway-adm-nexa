import { beforeEach, describe, expect, it, vi } from "vitest";
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
import { recordTokenUsage } from "@/lib/token-usage.server";

describe("captura por chave", () => {
  beforeEach(() => rpc.mockClear());
  it("registra o combo solicitado e os totais em uma única operação", async () => {
    await recordTokenUsage("owner-a", { input: 12, output: 8, total: 20 }, "key-a", "claude-opus-5-5");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("record_api_key_model_usage", { p_key_id: "key-a", p_user_id: "owner-a", p_input: 12, p_output: 8, p_total: 20, p_model: "claude-opus-5-5" });
  });
  it("grava 20 tokens somente na chave da chamada e não duplica o total da conta", async () => {
    await recordTokenUsage("owner-a", { input: 12, output: 8, total: 20 }, "key-a");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("record_api_key_usage", { p_key_id: "key-a", p_user_id: "owner-a", p_input: 12, p_output: 8, p_total: 20 });
  });
  it("chat do painel continua registrando somente o total da conta", async () => {
    await recordTokenUsage("owner-a", { input: 3, output: 4, total: 7 });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("record_token_usage", { p_user_id: "owner-a", p_input: 3, p_output: 4, p_total: 7 });
  });
  it("não inventa consumo quando o fornecedor não informa tokens", async () => {
    await recordTokenUsage("owner-a", { input: 0, output: 0, total: 0 }, "key-a");
    expect(rpc).not.toHaveBeenCalled();
  });
});
import { describe, expect, it } from "vitest";
import { aliasNameTaken, aliasTarget, type ModelAlias } from "@/lib/aliases";

const connections = [
  { id: "c1", base_url: "https://api.free.ai/v1", api_key: "k", models: ["deepseek/deepseek-v4.1-flash-1017"], enabled: true },
  { id: "c2", base_url: "https://api.tokens-token.com/v1", api_key: "k", models: ["claude-fable-5-2"], enabled: false },
];

const alias: ModelAlias = { id: "a1", name: "Nexa Pro", enabled: true, connection_id: "c1", model: "deepseek/deepseek-v4.1-flash-1017" };

describe("aliasTarget", () => {
  it("resolve o apelido para o modelo real da conexão", () => {
    const target = aliasTarget(alias, connections);
    expect(target?.model).toBe("deepseek/deepseek-v4.1-flash-1017");
    expect(target?.conn.id).toBe("c1");
  });

  it("recusa apelido desativado", () => {
    expect(aliasTarget({ ...alias, enabled: false }, connections)).toBeNull();
  });

  it("recusa quando a conexão está desativada", () => {
    expect(aliasTarget({ ...alias, connection_id: "c2", model: "claude-fable-5-2" }, connections)).toBeNull();
  });

  it("recusa quando a conexão não oferece mais o modelo", () => {
    expect(aliasTarget({ ...alias, model: "modelo-removido" }, connections)).toBeNull();
  });
});

describe("aliasNameTaken", () => {
  it("bloqueia nome igual a modelo, combo ou outro apelido", () => {
    expect(aliasNameTaken("claude-fable-5-2", [{ models: ["claude-fable-5-2"] }])).toBe(true);
    expect(aliasNameTaken("claude-auto", [{ names: ["claude-auto"] }])).toBe(true);
    expect(aliasNameTaken("Nexa Pro", [{ models: ["claude-fable-5-2"] }, { names: ["claude-auto"] }])).toBe(false);
  });
});

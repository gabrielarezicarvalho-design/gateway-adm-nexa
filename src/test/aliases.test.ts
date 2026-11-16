import { describe, expect, it } from "vitest";
import { aliasNameTaken, aliasTarget, withAliasIdentity, type ModelAlias } from "@/lib/aliases";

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

describe("withAliasIdentity", () => {
  it("prepends a system message naming the alias for OpenAI bodies", () => {
    const out = withAliasIdentity({ model: "m", messages: [{ role: "user", content: "oi" }] }, "Nexa Pro", false);
    expect(out.messages[0]).toMatchObject({ role: "system" });
    expect((out.messages[0] as { content: string }).content).toContain("Nexa Pro");
    expect(out.messages[1]).toMatchObject({ role: "user", content: "oi" });
  });

  it("keeps an existing system message after the identity", () => {
    const out = withAliasIdentity({ messages: [{ role: "system", content: "Seja breve." }, { role: "user", content: "oi" }] }, "Nexa Pro", false);
    expect(out.messages).toHaveLength(3);
    expect(out.messages[1]).toMatchObject({ content: "Seja breve." });
  });

  it("sets the system field for Anthropic bodies, preserving an existing one", () => {
    const fresh = withAliasIdentity({ model: "m", messages: [] }, "Nexa Pro", true);
    expect(typeof fresh.system).toBe("string");
    expect(fresh.system as string).toContain("Nexa Pro");
    const kept = withAliasIdentity({ model: "m", messages: [], system: "Responda em pt-BR." }, "Nexa Pro", true);
    expect(kept.system as string).toContain("Nexa Pro");
    expect(kept.system as string).toContain("Responda em pt-BR.");
  });
});

import { describe, expect, it } from "vitest";
import { SETUP_TARGETS, setupScript } from "@/lib/client-setup";
import { connectedToolGuide, type ConnectedTool } from "@/nexa-cloud/lib/connected-tool-guides";

const base = "https://tokenspro.site/api/public";
const model = "claude-opus-5-5";

describe("configuração da descoberta de combos no Claude Code", () => {
  it.each(SETUP_TARGETS.map((target) => target.id))("ativa a descoberta e mantém o combo escolhido em %s", (target) => {
    const script = setupScript(target, base, model);
    expect(script).toContain("CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY");
    expect(script).toContain(model);
    expect(script).toContain(base);
  });

  it("grava a ativação como texto no settings.json do VS Code", () => {
    const settings = JSON.parse(setupScript("vscode", base, model)) as { env: Record<string, string> };
    expect(settings.env["CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY"]).toBe("1");
    expect(settings.env["ANTHROPIC_MODEL"]).toBe(model);
  });

  it.each([true, false])("usa o domínio atual e ativa a descoberta nas janelas de conexão (Windows: %s)", (windows) => {
    const tool: ConnectedTool = { id: "claude", name: "Claude Code", x: 0, y: 0, size: 14, kind: "claude" };
    const guide = connectedToolGuide(tool, windows, false);
    expect(guide.code).toContain(base);
    expect(guide.code).toContain("CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY");
    expect(guide.code).not.toContain("cloudnexapro.site");
  });
});

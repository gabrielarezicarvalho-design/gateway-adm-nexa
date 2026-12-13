/** Tutoriais de configuração enviados aos clientes. Chave fica como marcador. */
export type SetupTarget = "bash" | "vscode" | "cmd" | "powershell";

export const SETUP_TARGETS: readonly { id: SetupTarget; label: string }[] = [
  { id: "bash", label: "Claude Code · Mac/Linux" },
  { id: "vscode", label: "VS Code" },
  { id: "cmd", label: "Windows · CMD" },
  { id: "powershell", label: "Windows · PowerShell" },
];

export const KEY_PLACEHOLDER = "SUA_CHAVE_AQUI";

const sq = (v: string) => `'${v.replaceAll("'", "'\\''")}'`;

export function setupScript(target: SetupTarget, baseUrl: string, model: string): string {
  const k = KEY_PLACEHOLDER;
  switch (target) {
    case "bash":
      return [
        `export ANTHROPIC_BASE_URL=${sq(baseUrl)}`,
        `export ANTHROPIC_AUTH_TOKEN=${sq(k)}`,
        "unset ANTHROPIC_API_KEY",
        "export CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1",
        `export ANTHROPIC_MODEL=${sq(model)}`,
        `export ANTHROPIC_DEFAULT_OPUS_MODEL=${sq(model)}`,
        `export ANTHROPIC_DEFAULT_SONNET_MODEL=${sq(model)}`,
        `export ANTHROPIC_DEFAULT_HAIKU_MODEL=${sq(model)}`,
        `claude --model ${sq(model)}`,
      ].join("\n");
    case "vscode":
      return JSON.stringify({
        env: {
          ANTHROPIC_BASE_URL: baseUrl,
          ANTHROPIC_AUTH_TOKEN: k,
          CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY: "1",
          ANTHROPIC_MODEL: model,
          ANTHROPIC_DEFAULT_OPUS_MODEL: model,
          ANTHROPIC_DEFAULT_SONNET_MODEL: model,
          ANTHROPIC_DEFAULT_HAIKU_MODEL: model,
        },
      }, null, 2);
    case "cmd":
      return [
        `setx ANTHROPIC_BASE_URL "${baseUrl}"`,
        `setx ANTHROPIC_AUTH_TOKEN "${k}"`,
        `setx CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY "1"`,
        `setx ANTHROPIC_MODEL "${model}"`,
        `setx ANTHROPIC_DEFAULT_OPUS_MODEL "${model}"`,
        `setx ANTHROPIC_DEFAULT_SONNET_MODEL "${model}"`,
        `setx ANTHROPIC_DEFAULT_HAIKU_MODEL "${model}"`,
      ].join("\n");
    case "powershell": {
      const set = (n: string, v: string) => `[Environment]::SetEnvironmentVariable("${n}", "${v}", "User")`;
      return [
        set("ANTHROPIC_BASE_URL", baseUrl),
        set("ANTHROPIC_AUTH_TOKEN", k),
        set("CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY", "1"),
        set("ANTHROPIC_MODEL", model),
        set("ANTHROPIC_DEFAULT_OPUS_MODEL", model),
        set("ANTHROPIC_DEFAULT_SONNET_MODEL", model),
        set("ANTHROPIC_DEFAULT_HAIKU_MODEL", model),
      ].join("\n");
    }
  }
}

export function setupSteps(target: SetupTarget): readonly string[] {
  const swap = `Troque ${KEY_PLACEHOLDER} pela sua chave.`;
  switch (target) {
    case "bash":
      return ["Instale o Claude Code: npm install -g @anthropic-ai/claude-code", swap, "Cole um comando por vez no Terminal, apertando Enter após cada um."];
    case "vscode":
      return ["Instale a extensão Claude Code no VS Code.", "Abra o arquivo ~/.claude/settings.json (no Windows: C:\\Users\\SeuUsuario\\.claude\\settings.json); crie se não existir.", swap, "Cole o conteúdo, salve e reinicie o VS Code."];
    case "cmd":
      return ["Instale o Claude Code: npm install -g @anthropic-ai/claude-code", swap, "Abra o Prompt de Comando (CMD) e cole um comando por vez, apertando Enter após cada um.", "Feche e abra o CMD de novo e digite: claude"];
    case "powershell":
      return ["Instale o Claude Code: npm install -g @anthropic-ai/claude-code", swap, "Abra o PowerShell e cole um comando por vez, apertando Enter após cada um.", "Feche e abra o PowerShell de novo e digite: claude"];
  }
}

export function setupTutorial(target: SetupTarget, baseUrl: string, model: string): string {
  const label = SETUP_TARGETS.find((t) => t.id === target)?.label ?? "";
  const steps = setupSteps(target).map((s, i) => `${i + 1}. ${s}`).join("\n");
  const script = setupScript(target, baseUrl, model);
  const body = target === "vscode"
    ? script
    : script.split("\n").map((c, i) => `▶️ Comando ${i + 1} (cole e aperte Enter):\n${c}`).join("\n\n");
  return `📘 Configuração Tokens Pro · ${label}\n\n${steps}\n\n${body}\n\n💬 Precisou de ajuda? Fale com nosso suporte!`;
}

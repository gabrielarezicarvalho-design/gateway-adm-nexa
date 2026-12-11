import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider, useLang } from "@/nexa-cloud/lib/i18n";

function Controls() {
  const { lang, setLang } = useLang();
  return <><button aria-label="set-en" onClick={() => setLang("en")} /><button aria-label="set-pt" onClick={() => setLang("pt")} /><output data-testid="language">{lang}</output></>;
}

afterEach(() => { cleanup(); localStorage.removeItem("nexa-lang"); });

describe("customer language behavior", () => {
  it("persists the choice and updates the document language", async () => {
    localStorage.setItem("nexa-lang", "pt");
    render(<LanguageProvider><Controls /></LanguageProvider>);
    fireEvent.click(screen.getByLabelText("set-en"));
    await waitFor(() => expect(document.documentElement.lang).toBe("en"));
    expect(localStorage.getItem("nexa-lang")).toBe("en");
    fireEvent.click(screen.getByLabelText("set-pt"));
    await waitFor(() => expect(document.documentElement.lang).toBe("pt-BR"));
    expect(localStorage.getItem("nexa-lang")).toBe("pt");
  });

  it("restores the saved choice when a new page mounts", async () => {
    localStorage.setItem("nexa-lang", "en");
    render(<LanguageProvider><Controls /></LanguageProvider>);
    await waitFor(() => expect(screen.getByTestId("language").textContent).toBe("en"));
  });

  it("leaves API commands and credentials intact through repeated switches and new content", async () => {
    localStorage.setItem("nexa-lang", "pt");
    const command = 'export ANTHROPIC_AUTH_TOKEN="SUA_CHAVE_AQUI"';
    render(<LanguageProvider><Controls /><pre data-testid="command">{command}</pre><code data-testid="model">claude-opus-5-5</code><span data-no-translate data-testid="credential">sk-nx-test-credential</span></LanguageProvider>);
    for (const choice of ["set-en", "set-pt", "set-en", "set-pt"]) {
      fireEvent.click(screen.getByLabelText(choice));
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(screen.getByTestId("command").textContent).toBe(command);
      expect(screen.getByTestId("model").textContent).toBe("claude-opus-5-5");
      expect(screen.getByTestId("credential").textContent).toBe("sk-nx-test-credential");
    }
  });
});
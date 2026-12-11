import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { LanguageProvider } from "@/nexa-cloud/lib/i18n";
import { LanguageToggle } from "@/nexa-cloud/components/LanguageToggle";
import "@/nexa-cloud/nexa-cloud.css";
import "@/nexa-cloud/nexa-client.css";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Nova senha — Tokens Pro" },
    { name: "description", content: "Defina uma nova senha para sua conta Tokens Pro." },
    { property: "og:title", content: "Nova senha — Tokens Pro" },
    { property: "og:description", content: "Recupere o acesso à sua conta Tokens Pro com uma nova senha." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Reset,
});

function Reset() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    setRecovery(hash.get("type") === "recovery" || query.get("type") === "recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") setRecovery(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!recovery) { setErro("Abra o link de recuperação enviado ao seu e-mail."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) setErro(error.message); else void navigate({ to: "/minha-chave" });
    setBusy(false);
  }
  return <div className="nexa-scope min-h-screen"><LanguageProvider><main className="lg-page lg-page-single"><section className="lg-left"><div className="lg-form"><LanguageToggle />
    <h1>Nova senha</h1>
    <p className="lg-sub">Defina a nova senha da sua conta Tokens Pro.</p>
    <form onSubmit={salvar}>
      <label htmlFor="nova">Nova senha</label>
      <div className="lg-password"><input id="nova" type="password" required minLength={6} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
      {erro && <p className="client-error" role="alert">{erro}</p>}
      <Button type="submit" className="lg-submit" disabled={busy}>{busy ? "Salvando…" : "Salvar"}</Button>
    </form>
  </div></section></main></LanguageProvider></div>;
}

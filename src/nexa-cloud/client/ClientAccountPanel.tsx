import { useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Github, KeyRound, Mail, Pencil, Phone, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { LanguageToggle } from "@/nexa-cloud/components/LanguageToggle";

export interface ClientAccountPanelProps { user: User; name: string; email: string; keyStatus: string; onLogout: () => void }

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current } as Parameters<typeof supabase.auth.updateUser>[0]);
      if (error) throw error;
      setFailed(false); setMessage("Senha alterada."); setCurrent(""); setNext("");
    } catch { setFailed(true); setMessage("Não foi possível trocar a senha. Confira a senha atual."); }
    finally { setBusy(false); }
  }
  return <section className="client-section client-panel"><div className="client-section-heading"><h2>Trocar senha</h2></div><form className="client-account-edit" onSubmit={(event) => void save(event)}><label htmlFor="client-current-password">Senha atual</label><Input id="client-current-password" type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /><label htmlFor="client-new-password">Nova senha</label><Input id="client-new-password" type="password" required minLength={6} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />{message && <p className={failed ? "client-error" : "client-notice"} role={failed ? "alert" : "status"}>{message}</p>}<div><Button className="client-primary" type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar nova senha"}</Button></div></form></section>;
}

export function ClientAccountPanel({ user, name, email, keyStatus, onLogout }: ClientAccountPanelProps) {
  const qc = useQueryClient();
  const account = useQuery({ queryKey: ["client-account", user.id], queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw new Error("Cadastro indisponível");
    return data.user;
  }, initialData: user });
  const factors = useQuery({ queryKey: ["client-mfa", user.id], queryFn: async () => {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    return data.all.some((factor) => factor.status === "verified");
  }, retry: false });
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const saved = account.data;
  const savedName = String(saved.user_metadata["display_name"] ?? saved.user_metadata["full_name"] ?? name);
  const savedPhone = String(saved.user_metadata["contact_phone"] ?? "");
  const google = saved.identities?.some((identity) => identity.provider === "google") ?? false;
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const { data, error } = await supabase.auth.updateUser({ data: { display_name: draftName.trim(), contact_phone: phone.trim() } });
      if (error || !data.user) throw new Error("Falha ao salvar");
      qc.setQueryData(["client-account", user.id], data.user);
      await qc.invalidateQueries({ queryKey: ["client-dashboard", user.id] });
      setEditing(false); setFailed(false); setMessage("Cadastro atualizado.");
    } catch { setFailed(true); setMessage("Não foi possível salvar o cadastro. Tente novamente."); }
    finally { setBusy(false); }
  }
  async function endOtherSessions() {
    setBusy(true); setMessage("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "others" });
      if (error) throw error;
      setFailed(false); setMessage("Outras sessões encerradas. Esta sessão continua ativa.");
    } catch { setFailed(true); setMessage("Não foi possível encerrar as outras sessões. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <div className="client-workspace-settings client-account-reference"><div className="client-section-heading"><div><h2>Conta</h2><p>Cadastro, segurança, contas vinculadas e sessão.</p></div></div>
    <div className="client-account-group-label">Cadastro</div><section className="client-section client-panel"><div className="client-section-heading"><div><h2>Dados do cliente</h2><p>Dados de contato da sua conta.</p></div></div><div className="client-account-tags"><span>ID: {user.id.slice(0, 13)}</span><span className={saved.email_confirmed_at ? "is-verified" : ""}><i />{saved.email_confirmed_at ? "E-mail verificado" : "E-mail não verificado"}</span><span><i />2FA {factors.isPending ? "Verificando…" : factors.error ? "Indisponível" : factors.data ? "Ativado" : "Desativado"}</span></div>
      {editing ? <form onSubmit={(event) => void save(event)} className="client-account-edit"><label htmlFor="client-account-name">Nome</label><Input id="client-account-name" autoComplete="name" required maxLength={100} value={draftName} onChange={(e) => setDraftName(e.target.value)} /><label htmlFor="client-account-phone">Telefone</label><Input id="client-account-phone" type="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} /><div><Button className="client-primary" type="submit" disabled={busy}>{busy ? "Salvando…" : "Salvar cadastro"}</Button><Button variant="outline" type="button" disabled={busy} onClick={() => setEditing(false)}>Cancelar</Button></div></form> : <><dl className="client-account-reference-rows"><div><dt><UserRound />Nome</dt><dd>{savedName}</dd></div><div><dt><Mail />E-mail</dt><dd>{email}</dd></div><div><dt><Phone />Telefone</dt><dd>{savedPhone || "Não informado"}</dd></div></dl><Button className="client-primary" onClick={() => { setDraftName(savedName); setPhone(savedPhone); setEditing(true); setMessage(""); }}><Pencil />Atualizar cadastro</Button></>}
    </section><div className="client-account-group-label">Segurança</div><section className="client-section client-panel"><div className="client-section-heading"><div><h2>Atividade da conta</h2><p>Informações de segurança da sua conta.</p></div></div><dl className="client-account-reference-rows"><div><dt><KeyRound />Chave de API</dt><dd>{keyStatus}</dd></div><div><dt>Último login</dt><dd>{saved.last_sign_in_at ? new Date(saved.last_sign_in_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "Indisponível"}</dd></div><div><dt>Sessões ativas</dt><dd>Esta sessão está ativa</dd></div></dl><Button variant="outline" disabled={busy} onClick={() => void endOtherSessions()}><ShieldCheck />Encerrar outras sessões</Button></section>
    <PasswordCard /><section className="client-section client-panel"><div className="client-section-heading"><h2>Contas conectadas</h2></div><div className="client-account-connections"><div><span>Google</span><span className={google ? "client-badge" : "text-muted-foreground"}>{google ? "Conectado" : "Não conectado"}</span></div><div><span><Github />GitHub</span><span className="text-muted-foreground">Não disponível</span></div></div></section>
    {account.error && <p role="alert" className="client-error">Não foi possível atualizar as informações da conta. <Button variant="link" onClick={() => void account.refetch()}>Tentar novamente</Button></p>}{message && <p role={failed ? "alert" : "status"} className={failed ? "client-error" : "client-notice"}>{message}</p>}
    <section className="client-section client-panel"><div className="client-section-heading"><div><h2>Preferências</h2><p>Idioma da sua conta</p></div><LanguageToggle /></div><Button variant="outline" onClick={onLogout}>Sair da conta</Button></section>
  </div>;
}
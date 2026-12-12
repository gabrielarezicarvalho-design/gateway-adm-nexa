import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import iconAsset from "@/assets/tokens-pro-logo.png.asset.json";
import { checkoutPlan } from "@/lib/plan-checkout";
import { formatPlanPrice } from "@/lib/plans";
import { checkPlanPix, startPlanPix } from "@/lib/plan-checkout.functions";
import { useClientUser } from "@/nexa-cloud/client/useClientUser";
import { useLang } from "@/nexa-cloud/lib/i18n";
import "@/nexa-cloud/plan-checkout.css";

const maskPhone = (v: string) => { const d = v.replace(/\D/g, "").slice(0, 11); return d.length <= 2 ? d : d.length <= 7 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
const maskCpf = (v: string) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");

/** PIX checkout popup for the /tokens-pro plan buttons; price and key come from the server. */
export function PlanCheckoutDialog({ planCode, onClose }: { planCode: string | null; onClose: () => void }) {
  const { t } = useLang();
  const plan = planCode ? checkoutPlan(planCode) : null;
  const { user } = useClientUser();
  const startFn = useServerFn(startPlanPix);
  const checkFn = useServerFn(checkPlanPix);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cpf, setCpf] = useState("");
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const [msg, setMsg] = useState("");
  const [pix, setPix] = useState<{ id: string; qrCode: string; qrBase64: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [aprovado, setAprovado] = useState(false);

  useEffect(() => {
    if (!user?.email) return;
    setEmail(user.email);
    const meta = user.user_metadata as Record<string, unknown> | undefined;
    setName((n) => n || String(meta?.["display_name"] ?? meta?.["full_name"] ?? meta?.["name"] ?? ""));
  }, [user]);

  useEffect(() => { if (planCode) { setPix(null); setAprovado(false); setErro(""); setMsg(""); } }, [planCode]);

  useEffect(() => {
    if (!pix || aprovado) return;
    const i = setInterval(async () => {
      try { const r = await checkFn({ data: { id: pix.id } }); if (r.status === "approved") setAprovado(true); } catch { /* tenta de novo */ }
    }, 5000);
    return () => clearInterval(i);
  }, [pix, aprovado, checkFn]);

  const gerar = async (e: { preventDefault: () => void }) => {
    e.preventDefault(); if (!plan) return; setErro(""); setBusy(true);
    try { setPix(await startFn({ data: { plan: plan.code, name, email, cpf, phone } })); }
    catch (err) { setErro(err instanceof Error ? err.message : t("Erro ao gerar o PIX.")); }
    finally { setBusy(false); }
  };
  const copy = async () => {
    if (!pix) return;
    try { await navigator.clipboard.writeText(pix.qrCode); } catch { /* sem permissão */ }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };
  const verify = async () => {
    if (!pix) return;
    setChecking(true); setMsg("");
    try { const r = await checkFn({ data: { id: pix.id } }); if (r.status === "approved") setAprovado(true); else setMsg(t("Pagamento ainda não identificado. Aguarde alguns segundos.")); }
    catch { setMsg(t("Não foi possível verificar agora.")); }
    finally { setChecking(false); }
  };

  const price = plan ? `R$ ${formatPlanPrice(plan.priceCents)}` : "";
  const monthly = plan?.days !== null && plan !== null;

  return (
    <Dialog open={!!plan} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="pco-dialog">
        {plan && <div className="pco-grid">
          <section className="pco-left">
            <div className="pco-brand"><img src={iconAsset.url} alt="" width={24} height={24} /> TOKENS <span>PRO</span></div>
            <p className="pco-label">{t("Assinar")} {plan.label}</p>
            <div className="pco-big"><strong>{price}</strong>{monthly && <span>{t("por")}<br />{t("mês")}</span>}</div>
            <div className="pco-item"><span className="pco-item-ico"><img src={iconAsset.url} alt="" width={18} height={18} /></span><div><b>{plan.label}</b><small>{monthly ? t("30 dias de acesso") : t("Pacote sem prazo")}</small></div><b>{price}</b></div>
            <div className="pco-row"><span>Subtotal</span><span>{price}</span></div>
            <div className="pco-row pco-muted"><span>{t("Taxas")}</span><span>R$ 0,00</span></div>
            <div className="pco-row pco-total"><span>{t("Total a pagar hoje")}</span><span>{price}</span></div>
            <footer className="pco-foot"><Lock size={12} /> {t("Pagamento seguro")} <i /> <Link to="/termos">{t("Termos")}</Link> <Link to="/reembolso">{t("Reembolso")}</Link></footer>
          </section>
          <section className="pco-right">
            <DialogTitle className="sr-only">{t("Pagamento do plano")}</DialogTitle>
            <DialogDescription className="sr-only">{t("Pague com PIX e receba sua chave na hora.")}</DialogDescription>
            {aprovado ? <div className="pco-pix">
              <h2>{t("Pagamento aprovado!")}</h2>
              <p>{t("Sua chave foi gerada no e-mail")} <b>{email}</b>. {t("Entre com esse e-mail para ver sua chave.")}</p>
              <Link to="/minha-chave" className="pco-pay">{t("Ver minha chave →")}</Link>
            </div> : pix ? <div className="pco-pix">
              <h2>{t("Escaneie o QR Code PIX")}</h2>
              {pix.qrBase64 && <img src={`data:image/png;base64,${pix.qrBase64}`} alt="QR Code PIX" width={200} height={200} />}
              <button type="button" className="pco-code" onClick={copy}>{pix.qrCode}</button>
              <button type="button" className="pco-outline" onClick={copy}>{copied ? t("✓ Código copiado!") : t("⧉ Copiar Código PIX")}</button>
              <button type="button" className="pco-pay" onClick={verify} disabled={checking}>{checking ? t("Verificando…") : t("✓ Já paguei, verificar agora")}</button>
              <p className="pco-note">{msg || t("Aguardando pagamento… a janela muda sozinha após a confirmação.")}</p>
            </div> : <form onSubmit={gerar}>
              <p className="pco-h">{t("Conta")}</p>
              <div className="pco-box pco-account"><img className="pco-avatar" src={iconAsset.url} alt="" width={36} height={36} />
                {user?.email ? <div><b>{name || user.email}</b><small>{user.email}</small></div>
                  : <input required type="email" placeholder={t("Seu e-mail (a chave fica nele)")} value={email} onChange={(e) => setEmail(e.target.value)} />}
              </div>
              <p className="pco-h">{t("Forma de pagamento")}</p>
              <div className="pco-box">
                <div className="pco-method"><span className="pco-dot" aria-hidden="true">◆</span> PIX <small>{t("Aprovação na hora")}</small></div>
                <div className="pco-fields">
                  <label>{t("Nome completo")}<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></label>
                  <label>{t("Telefone")}<input required inputMode="tel" minLength={14} placeholder="(11) 91234-5678" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} /></label>
                  <label>CPF<input required inputMode="numeric" minLength={14} placeholder="000.000.000-00" value={cpf} onChange={(e) => setCpf(maskCpf(e.target.value))} /></label>
                </div>
              </div>
              <button type="submit" className="pco-pay" disabled={busy}>{busy ? t("Abrindo…") : <>{t("Pagar")} {price}</>}</button>
              {erro && <p className="pco-note pco-err">{erro}</p>}
              <p className="pco-note">{t("Ao pagar, você concorda com os")} <Link to="/termos">{t("Termos")}</Link>.<br />{t("Desistiu em até 3 dias? O reembolso é integral.")}</p>
            </form>}
          </section>
        </div>}
      </DialogContent>
    </Dialog>
  );
}

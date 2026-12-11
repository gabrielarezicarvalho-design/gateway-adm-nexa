import { useState } from "react";
import { plansSupportUrl } from "@/lib/plans";
import { useLang } from "../lib/i18n";

/** Cartão de ajuda ao lado do aplicativo: a pergunta vai para o atendimento no WhatsApp. */
export function ConfigAssistant() {
  const { t } = useLang();
  const [question, setQuestion] = useState("");
  const [sent, setSent] = useState(false);

  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    const text = question.trim();
    if (!text) return;
    window.open(plansSupportUrl(`Dúvida na configuração: ${text}`), "_blank", "noopener,noreferrer");
    setSent(true);
  };

  return (
    <div className="oc-chat">
      <p className="oc-eyebrow">{t("Dúvida na configuração?")}</p>
      <h3>{t("Pergunte ao assistente do Tokens Pro")}</h3>
      <p className="oc-vazio">
        {t('Ex.: "Onde eu colo o opencode.json?" ou "Como defino minha chave no terminal?"')}
      </p>
      <form className="oc-form" onSubmit={ask}>
        <input
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            setSent(false);
          }}
          placeholder={t("Digite sua pergunta…")}
          aria-label={t("Sua pergunta")}
        />
        <button type="submit" disabled={!question.trim()}>
          {t("Perguntar")}
        </button>
      </form>
      <small className="oc-nota">
        {sent
          ? t("Abrimos o atendimento no WhatsApp com a sua pergunta escrita.")
          : t("Sua pergunta vai direto para o nosso atendimento no WhatsApp.")}
      </small>
    </div>
  );
}

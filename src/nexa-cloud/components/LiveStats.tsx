import { useQuery } from "@tanstack/react-query";
import { getSiteStats } from "@/lib/site-stats.functions";
import { useLang } from "@/nexa-cloud/lib/i18n";

/** "Em tempo real" counters fed by real gateway aggregates. */
export function LiveStats() {
  const { t, lang } = useLang();
  const locale = lang === "en" ? "en-US" : "pt-BR";
  const fmt = (n: number) => n.toLocaleString(locale);
  const { data: s } = useQuery({ queryKey: ["site-live-stats"], queryFn: () => getSiteStats(), refetchInterval: 2000 });
  const total = (s?.inputTokens ?? 0) + (s?.outputTokens ?? 0);
  const rate = s && s.callsToday > 0 ? (s.successToday / s.callsToday) * 100 : 100;
  return <section className="gateway-band gateway-offerings gateway-live"><div className="wide">
    <div className="gateway-live-head">
      <div><p className="eyebrow">{t("EM TEMPO REAL")}</p><h2>{t("Veja o TOKENS PRO")}<br /><em>{t("em movimento.")}</em></h2></div>
      <span className="live-badge"><i aria-hidden="true" />{t("Atualização ao vivo · a cada 2 segundos")}</span>
    </div>
    <div className="gateway-offering-grid live-stats-grid">
      <article><span>{t("Tokens contabilizados")}</span><strong className="accent">{fmt(total)}</strong><p>{t("Entrada")} {fmt(s?.inputTokens ?? 0)} · {t("saída")} {fmt(s?.outputTokens ?? 0)}</p></article>
      <article><span>{t("Chamadas hoje")}</span><strong>{fmt(s?.callsToday ?? 0)}</strong><p>{t("Taxa de sucesso")} {rate.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%</p></article>
      <article><span>{t("Modelos no catálogo")}</span><strong>{fmt(s?.modelsEnabled ?? 0)}</strong><p>{t("Catálogo real · atualização a cada 2 segundos")}</p></article>
    </div>
  </div></section>;
}

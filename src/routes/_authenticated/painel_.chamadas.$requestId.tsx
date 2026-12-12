import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Clock, Copy, AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getRequestDetail } from "@/lib/request-detail.functions";
import { failureCause } from "@/lib/request-failure";

const detailQuery = (id: string) => queryOptions({
  queryKey: ["gateway-request-detail", id],
  queryFn: () => getRequestDetail({ data: { id } }),
  staleTime: 5000,
});

export const Route = createFileRoute("/_authenticated/painel_/chamadas/$requestId")({
  head: () => ({ meta: [
    { title: "Detalhes da falha — Tokens Gateway" },
    { name: "description", content: "Resposta do fornecedor, causa registrada e tempo até a falha da chamada." },
    { property: "og:title", content: "Detalhes da falha — Tokens Gateway" },
    { property: "og:description", content: "Diagnóstico privado de chamadas com falha no Tokens Gateway." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ params, context }) => context.queryClient.ensureQueryData(detailQuery(params.requestId)),
  component: RequestDetailPage,
  pendingComponent: () => <div role="status" className="grid-bg flex min-h-screen items-center justify-center text-muted-foreground">Carregando chamada…</div>,
  errorComponent: ({ reset }) => <div className="grid-bg min-h-screen px-4 py-10"><div className="mx-auto max-w-4xl space-y-5"><BackLink /><p role="alert" className="text-destructive">Não foi possível carregar os detalhes desta chamada.</p><Button variant="outline" onClick={reset}>Tentar novamente</Button></div></div>,
});

function BackLink() {
  return <Button variant="ghost" asChild><Link to="/painel" search={{ tab: "logs" }}><ArrowLeft /> Voltar aos Logs</Link></Button>;
}

function RequestDetailPage() {
  const { requestId } = Route.useParams();
  const { data } = useSuspenseQuery(detailQuery(requestId));
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  if (!data) return <div className="grid-bg min-h-screen px-4 py-10"><main className="mx-auto max-w-4xl space-y-5"><BackLink /><h1 className="font-display text-2xl font-semibold">Chamada não encontrada</h1><p className="text-muted-foreground">Esta chamada não está disponível para sua conta ou não terminou com falha.</p></main></div>;
  const { log, failure } = data;
  const raw = failure?.raw_response;
  const facts = [
    ["Cliente", log.client_name], ["Fornecedor", log.provider_name],
    ["Modelo pedido", log.model], ["Modelo do fornecedor", log.provider_model],
    ["Operação", log.endpoint], ["Quando · Brasília", new Date(log.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })],
    ["HTTP do fornecedor", log.upstream_status === null ? "Não recebido" : String(log.upstream_status)],
    ["Resultado do gateway", log.http_status === null ? "Não registrado" : String(log.http_status)],
  ];
  async function copy() {
    if (!raw) return;
    try { await navigator.clipboard.writeText(raw); setCopyState("copied"); } catch { setCopyState("error"); }
  }
  return <div className="grid-bg min-h-screen min-w-0 px-3 py-5 sm:px-6 sm:py-8"><main className="mx-auto max-w-5xl space-y-7">
    <BackLink />
    <header className="space-y-3 border-b pb-6">
      <p className="flex items-center gap-2 text-sm text-destructive"><AlertTriangle className="size-4" /> {log.state === "cancelled" ? "Chamada cancelada" : "Chamada com falha"}</p>
      <h1 className="font-display text-2xl font-semibold sm:text-3xl">Detalhes da chamada</h1>
      <p className="break-all font-mono text-xs text-muted-foreground">{log.id}</p>
      <p className="flex items-center gap-2 text-sm"><Clock className="size-4 text-primary" /><span>Tempo até a falha: <strong>{log.duration_ms === null ? "Não registrado" : `${(log.duration_ms / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 })} s`}</strong></span></p>
    </header>
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">{facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="mb-1 text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value}</dd></div>)}</dl>
    <section className="space-y-3 border-y py-6"><h2 className="font-display text-lg font-semibold">Causa identificada</h2><p className="whitespace-pre-wrap break-words text-sm">{failure?.cause ?? failureCause(log.http_status ?? 502, log.upstream_status)}</p>{!failure && <p className="text-sm text-muted-foreground">Esta chamada não possui detalhes capturados. O motivo acima considera apenas os códigos registrados, não confirma a causa específica.</p>}</section>
    <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg font-semibold">Resposta bruta do fornecedor</h2>{raw && <Button variant="outline" size="sm" onClick={copy}><Copy /> {copyState === "copied" ? "Copiada" : "Copiar resposta"}</Button>}</div>
      <p className="text-xs text-muted-foreground">Segredos mascarados. Em respostas contínuas, o evento de erro pode ser exibido em vez da transmissão inteira.</p>
      {raw ? <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-all rounded-md border bg-card p-4 font-mono text-xs leading-relaxed">{raw}</pre> : <p className="border-l-2 border-border py-3 pl-4 text-sm text-muted-foreground">{failure ? "Nenhuma resposta do fornecedor foi capturada nesta falha." : "Resposta não registrada nesta chamada antiga. Não é possível recuperar o conteúdo retroativamente."}</p>}
      {failure?.truncated && <p className="text-xs text-chart-3">Resposta parcial: o limite de captura ou o prazo de leitura foi atingido.</p>}
      {copyState === "error" && <p role="alert" className="text-sm text-destructive">Não foi possível copiar. Selecione o texto da resposta.</p>}
    </section>
  </main></div>;
}

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, ArrowLeft, ClipboardCheck, Copy, LoaderCircle, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { analyzeGatewayError } from "@/lib/gateway-diagnostic.functions";
import { maskDiagnosticText, maskPayloadDraft, prepareDiagnostic, type DiagnosticInput } from "@/lib/gateway-diagnostic";

export function GatewayErrorDiagnostic() {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState("");
  const [endpoint, setEndpoint] = useState<DiagnosticInput["endpoint"]>("/v1/messages");
  const [error, setError] = useState("");
  const [payload, setPayload] = useState("");
  const [prepared, setPrepared] = useState<DiagnosticInput | null>(null);
  const [validation, setValidation] = useState("");
  const [copied, setCopied] = useState(false);
  const analyze = useServerFn(analyzeGatewayError);
  const mutation = useMutation({ mutationFn: (data: DiagnosticInput) => analyze({ data }), retry: false });
  const busy = mutation.isPending;
  const response = mutation.data;

  function review() {
    mutation.reset(); setCopied(false);
    try {
      const safe = prepareDiagnostic({ status: 400, provider, endpoint, error, payload });
      setProvider(safe.provider); setError(safe.error); setPayload(safe.payload);
      setPrepared(safe); setValidation("");
    } catch (failure) {
      setValidation(failure instanceof Error && failure.message.startsWith("O payload") ? failure.message : "Informe o fornecedor, o erro e um payload JSON válido de até 60.000 caracteres.");
    }
  }

  function clear() {
    setProvider(""); setError(""); setPayload(""); setPrepared(null); setValidation(""); setCopied(false); mutation.reset();
  }

  async function copyExample() {
    if (!response?.ok || !response.result.correctedPayload) return;
    try { await navigator.clipboard.writeText(response.result.correctedPayload); setCopied(true); }
    catch { setValidation("Não foi possível copiar o exemplo."); }
  }

  return <Dialog open={open} onOpenChange={(value) => { if (!busy) { setOpen(value); if (!value) { setPrepared(null); mutation.reset(); } } }}>
    <DialogTrigger asChild><Button variant="outline" size="sm"><Sparkles /> Diagnosticar erro 400</Button></DialogTrigger>
    <DialogContent className="max-w-3xl" onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onPointerDownOutside={(event) => { if (busy) event.preventDefault(); }}>
      <DialogHeader className="pr-6 text-left">
        <DialogTitle className="flex items-center gap-2 font-display"><Sparkles className="size-5 shrink-0 text-primary" /> Diagnóstico de erro 400</DialogTitle>
        <DialogDescription>Revise os dados mascarados antes de enviá-los à IA. A análise usa créditos de IA do projeto e não aplica alterações.</DialogDescription>
      </DialogHeader>
      {!prepared ? <form id="gateway-diagnostic-form" onSubmit={(event) => { event.preventDefault(); review(); }} className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="diagnostic-provider">Fornecedor</Label><Input id="diagnostic-provider" value={provider} onChange={(event) => setProvider(maskDiagnosticText(event.target.value))} maxLength={120} placeholder="Nome do fornecedor" autoComplete="off" required /></div>
          <div className="space-y-2"><Label htmlFor="diagnostic-endpoint">Endpoint solicitado</Label><Select value={endpoint} onValueChange={(value) => { if (value === "/v1/messages" || value === "/v1/chat/completions" || value === "/v1/responses") setEndpoint(value); }}><SelectTrigger id="diagnostic-endpoint" className="font-mono text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="/v1/messages">/v1/messages</SelectItem><SelectItem value="/v1/chat/completions">/v1/chat/completions</SelectItem><SelectItem value="/v1/responses">/v1/responses</SelectItem></SelectContent></Select></div>
        </div>
        <div className="space-y-2"><Label htmlFor="diagnostic-error">Erro 400 recebido</Label><Textarea id="diagnostic-error" value={error} onChange={(event) => setError(maskDiagnosticText(event.target.value))} maxLength={8000} rows={3} placeholder="Mensagem de erro recebida" autoComplete="off" spellCheck={false} required /></div>
        <div className="space-y-2"><Label htmlFor="diagnostic-payload">Payload JSON</Label><Textarea id="diagnostic-payload" value={payload} onChange={(event) => setPayload(maskPayloadDraft(event.target.value))} maxLength={60000} rows={9} className="font-mono text-xs" placeholder={'{ "model": "nome-do-combo", "messages": [] }'} autoComplete="off" spellCheck={false} required /></div>
        <p className="flex items-start gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0 text-primary" /> Chaves, senhas e cabeçalhos de acesso são mascarados. Revise também dados pessoais e segredos sem identificação antes de continuar.</p>
      </form> : <div className="min-w-0 space-y-5">
        {!response?.ok && <section className="min-w-0 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-primary" /> Dados que serão enviados</h3>
          <p className="break-words text-xs text-muted-foreground">{prepared.provider} · HTTP 400 · <span className="font-mono">{prepared.endpoint}</span></p>
          <pre className="max-h-28 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-muted/40 p-3 text-xs">{prepared.error}</pre>
          <pre aria-label="Payload mascarado" className="max-h-64 overflow-y-auto whitespace-pre-wrap break-all rounded-md border bg-muted/40 p-3 font-mono text-xs">{prepared.payload}</pre>
          <p className="text-xs text-muted-foreground">O erro e o payload não serão salvos no histórico do painel. A solicitação original não será reenviada ao fornecedor.</p>
        </section>}
        {busy && <div role="status" className="flex items-center gap-3 border-y py-5 text-sm text-muted-foreground"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none text-primary" /> Analisando incompatibilidades…</div>}
        {response?.ok && <section aria-label="Resultado do diagnóstico" className="min-w-0 space-y-5">
          <div className="space-y-2 border-b pb-4"><h3 className="flex items-center gap-2 font-display font-semibold"><ClipboardCheck className="size-5 text-primary" /> Resultado da análise</h3><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{response.result.summary}</p></div>
          <div className="divide-y">{response.result.findings.map((finding, index) => <div key={index} className="min-w-0 space-y-2 py-3">
            <div className="flex flex-wrap items-center gap-2"><span className="break-all font-mono text-xs text-primary">{finding.field}</span><span className="text-xs text-muted-foreground">{finding.certainty === "confirmed" ? "Evidência no payload" : "Hipótese a confirmar"}</span></div>
            <p className="whitespace-pre-wrap break-words text-sm">{finding.reason}</p><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground"><span className="font-semibold text-foreground">Sugestão: </span>{finding.correction}</p>
          </div>)}</div>
          {response.result.correctedPayload && <div className="min-w-0 space-y-2"><div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Exemplo sugerido</h4><Button size="icon" variant="ghost" aria-label={copied ? "Exemplo copiado" : "Copiar exemplo"} title={copied ? "Exemplo copiado" : "Copiar exemplo"} onClick={copyExample}>{copied ? <ClipboardCheck /> : <Copy />}</Button></div><pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-all rounded-md border bg-muted/40 p-3 font-mono text-xs">{response.result.correctedPayload}</pre></div>}
          {response.result.missingEvidence.length > 0 && <div className="space-y-2"><h4 className="text-sm font-semibold">O que falta confirmar</h4><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{response.result.missingEvidence.map((item, index) => <li key={index} className="break-words">{item}</li>)}</ul></div>}
          <p className="text-xs text-muted-foreground">Sugestões da IA; nenhuma alteração foi aplicada.</p>
        </section>}
        {response?.reference && <p className="break-all font-mono text-[10px] text-muted-foreground">Referência: {response.reference}</p>}
      </div>}
      {(validation || mutation.isError || response && !response.ok) && <p role="alert" className="flex items-start gap-2 break-words text-sm text-destructive"><AlertTriangle className="size-4 shrink-0" />{validation || (response && !response.ok ? response.error : "Não foi possível analisar. Verifique seu acesso administrativo e tente novamente.")}</p>}
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={clear} disabled={busy}><Trash2 /> Limpar</Button>
        {prepared ? <><Button type="button" variant="outline" disabled={busy} onClick={() => { setPrepared(null); mutation.reset(); setValidation(""); }}><ArrowLeft /> Editar dados</Button>{!response?.ok && <Button disabled={busy} onClick={() => mutation.mutate(prepared)}>{busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Sparkles />} {busy ? "Analisando…" : "Analisar com IA"}</Button>}</> : <Button type="submit" form="gateway-diagnostic-form"><ShieldCheck /> Revisar envio</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
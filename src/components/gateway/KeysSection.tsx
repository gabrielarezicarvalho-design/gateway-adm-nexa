import { TOKEN_PACKAGE_SIZES } from "@/lib/plans";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, KeyRound, RotateCcw, Ban, Trash2, Plus, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createApiKey, resetApiKey, updateKeyLimit } from "@/lib/gateway.functions";
import { GATEWAY_BASE_URL, GATEWAY_ORIGIN } from "@/lib/gateway-config";
import { KeyStatisticsDialog } from "./KeyStatisticsDialog";
import { KeyPlanDialog, KeyPlanField } from "./KeyPlanField";
import { keyPlanLabel, keyPlanSchema, keyPlanDailyLimit, type KeyPlanCode } from "@/lib/key-plans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const SCOPES = [
  { id: "chat", label: "Chat / completions" },
  { id: "embeddings", label: "Embeddings" },
  { id: "images", label: "Imagens" },
  { id: "models", label: "Listar modelos" },
  { id: "admin", label: "Administração" },
];

/** Pacotes do site (até 250 milhões) usados como atalhos de limite. */
export const TOKEN_PRESETS = TOKEN_PACKAGE_SIZES;


/** Mensagem entregue ao cliente junto com a chave recém-gerada. */
export function buildClientMessage(key: string): string {
  return `🎥 Vídeo Tutorial: 
https://youtu.be/7DyTxYUXCrw?is=gtn5CIon48QwrP3L

━━━━━━━━━━━━━━━━

🌐 URL Base: ${GATEWAY_BASE_URL}


🔑 API Key: ${key}


📊 Consultar Consumo: ${GATEWAY_ORIGIN}

━━━━━━━━━━━━━━━━

⚠️ INFORMAÇÕES IMPORTANTES


🔒 Seu acesso é pessoal e exclusivo.


🚫 Não compartilhe sua API Key com terceiros.


🚫 Não utilize vpn para ativação ( BLOQUEIA )


📊 Acompanhe seus gastos e consumo pelo link acima.


💬 Precisou de ajuda? Entre em contato com nosso suporte!`;
}

function TokenPresets({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {TOKEN_PRESETS.map((n) => (
        <Button key={n} type="button" size="sm" variant={value === String(n) ? "default" : "outline"} onClick={() => onPick(String(n))}>{n / 1_000_000} milhões</Button>
      ))}
      <Button type="button" size="sm" variant={value === "" ? "default" : "outline"} onClick={() => onPick("")}>Sem limite</Button>
    </div>
  );
}

export const keysQuery = {
  queryKey: ["api_keys"],
  queryFn: async () => {
    const { data, error } = await supabase.from("api_keys").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
};

export function KeysSection() {
  const qc = useQueryClient();
  const { data: keys = [] } = useQuery(keysQuery);
  const create = useServerFn(createApiKey);
  const reset = useServerFn(resetApiKey);
  const saveLimit = useServerFn(updateKeyLimit);
  const [limit, setLimit] = useState("");
  const [editingLimit, setEditingLimit] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [planCode, setPlanCode] = useState<KeyPlanCode | "">("");
  const [editingPlan, setEditingPlan] = useState<string | null>(null);
  const [clientFor, setClientFor] = useState<string | null>(null);
  const [clientEmail, setClientEmail] = useState("");
  const planKey = keys.find((key) => key.id === editingPlan);
  const [scopes, setScopes] = useState<string[]>(["chat", "models"]);
  const [rate, setRate] = useState(60);
  const [expires, setExpires] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const [statisticsId, setStatisticsId] = useState<string | null>(null);
  const statisticsKey = keys.find((key) => key.id === statisticsId);
  const [confirm, setConfirm] = useState<{ type: "reset" | "revoke" | "delete"; id: string; name: string } | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: ["api_keys"] });
  const createMutation = useMutation({ mutationFn: create });

  async function onCreate() {
    try {
      const r = await createMutation.mutateAsync({ data: { name, scopes, rateLimit: rate, expiresAt: expires ? new Date(expires).toISOString() : null, tokenLimit: limit.trim() ? Number(limit) : null, planCode: keyPlanSchema.parse(planCode) } });
      setOpen(false); setName(""); setShown(r.key); refresh();
    } catch (e) { toast.error((e as Error).message); }
  }

  async function onConfirm() {
    if (!confirm) return;
    try {
      if (confirm.type === "reset") {
        const r = await reset({ data: { id: confirm.id } });
        setShown(r.key);
      } else if (confirm.type === "revoke") {
        const { error } = await supabase.from("api_keys").update({ status: "revoked", revoked_at: new Date().toISOString() }).eq("id", confirm.id);
        if (error) throw error;
        toast.success("Chave revogada");
      } else {
        const { error } = await supabase.from("api_keys").delete().eq("id", confirm.id);
        if (error) throw error;
        toast.success("Chave excluída");
      }
      refresh();
    } catch (e) { toast.error((e as Error).message); }
    setConfirm(null);
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold">Chaves de API</h2>
          <p className="text-sm text-muted-foreground">Crie, resete e revogue as chaves do seu gateway.</p>
        </div>
        <Button onClick={() => { setLimit(""); setPlanCode(""); setOpen(true); }}><Plus /> Nova chave</Button>
      </div>

      {keys.length === 0 && <Empty text="Nenhuma chave ainda. Crie a primeira." />}
      <div className="grid gap-3">
        {keys.map((k) => (
          <div key={k.id} className="terminal-card flex flex-col gap-3 p-4 md:flex-row md:items-center">
            <KeyRound className="hidden size-5 text-primary md:block" />
            <button type="button" aria-label={`Ver estatísticas de ${k.name}`} onClick={() => setStatisticsId(k.id)} className="min-w-0 flex-1 cursor-pointer rounded-md text-left transition-colors hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-ring">
              <span className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 break-words font-medium">{k.name}</span>
                <Badge variant={k.status === "active" ? "default" : "destructive"}>{k.status === "active" ? "ativa" : "revogada"}</Badge>
                <Badge variant="outline">{keyPlanLabel(k.plan_code)}</Badge>
              </span>
              <span className="block truncate font-mono text-xs text-muted-foreground">{k.key_prefix}••••••••••••</span>
              <span className="block text-xs text-muted-foreground">
                Criada {new Date(k.created_at).toLocaleDateString("pt-BR")} · {k.rate_limit} req/min
                {k.expires_at && ` · expira ${new Date(k.expires_at).toLocaleDateString("pt-BR")}`}
                {` · ${keyPlanDailyLimit(k.plan_code) !== null ? `${keyPlanDailyLimit(k.plan_code)?.toLocaleString("pt-BR")} tokens/ciclo de 24h · saldo restante não acumula` : k.token_limit === null ? "sem limite de tokens" : `${k.token_limit.toLocaleString("pt-BR")} tokens de limite`}`}
              </span>
              {k.client_email && <span className="block truncate text-xs text-muted-foreground">Cliente: {k.client_email}</span>}
              <span className="mt-1 block text-xs text-primary">Ver estatísticas →</span>
            </button>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditingPlan(k.id)}>Plano</Button>
              <Button size="sm" variant="outline" onClick={() => { setClientFor(k.id); setClientEmail(k.client_email ?? ""); }}><UserRound /> Cliente</Button>
              {k.plan_code === "tokens" && <Button size="sm" variant="outline" onClick={() => { setEditingLimit(k.id); setLimit(k.token_limit === null ? "" : String(k.token_limit)); }}>Limite de tokens</Button>}
              <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "reset", id: k.id, name: k.name })}><RotateCcw /> Resetar</Button>
              {k.status === "active" && (
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "revoke", id: k.id, name: k.name })}><Ban /> Revogar</Button>
              )}
              <Button size="icon" variant="ghost" aria-label="Excluir" onClick={() => setConfirm({ type: "delete", id: k.id, name: k.name })}><Trash2 /></Button>
            </div>
          </div>
        ))}
      </div>

      {statisticsKey && <KeyStatisticsDialog key={statisticsKey.id} apiKey={statisticsKey} onClose={() => setStatisticsId(null)} />}
      {planKey && <KeyPlanDialog key={planKey.id} apiKey={planKey} onClose={() => setEditingPlan(null)} />}
      <Dialog open={clientFor !== null} onOpenChange={(value) => { if (!value) setClientFor(null); }}>
        <DialogContent><DialogHeader><DialogTitle>E-mail do cliente</DialogTitle><DialogDescription>O cliente que entrar em "Entrar" com este e-mail confirmado verá esta chave no painel dele. Em branco desliga a chave de qualquer cliente.</DialogDescription></DialogHeader>
          <Input aria-label="E-mail do cliente" type="email" maxLength={254} value={clientEmail} onChange={(event) => setClientEmail(event.target.value)} placeholder="cliente@exemplo.com" />
          <DialogFooter><Button onClick={async () => {
            if (!clientFor) return;
            const value = clientEmail.trim().toLowerCase();
            if (value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) { toast.error("E-mail inválido."); return; }
            const { error } = await supabase.from("api_keys").update({ client_email: value || null }).eq("id", clientFor);
            if (error) { toast.error("Não foi possível salvar o e-mail."); return; }
            setClientFor(null); refresh(); toast.success(value ? "Chave ligada ao cliente" : "Chave desligada do cliente");
          }}>Salvar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={editingLimit !== null} onOpenChange={(value) => { if (!value) setEditingLimit(null); }}>
        <DialogContent><DialogHeader><DialogTitle>Limite de tokens da chave</DialogTitle><DialogDescription>Limite total acumulado. Em branco mantém a chave sem limite. A última resposta e chamadas já em andamento podem ultrapassar o saldo; novas chamadas são bloqueadas quando ele esgota.</DialogDescription></DialogHeader><Input aria-label="Limite total de tokens" type="number" min={0} step={1} value={limit} onChange={(event) => setLimit(event.target.value)} placeholder="Sem limite" /><TokenPresets value={limit} onPick={setLimit} /><DialogFooter><Button onClick={async () => { if (!editingLimit) return; try { await saveLimit({ data: { id: editingLimit, tokenLimit: limit.trim() ? Number(limit) : null } }); setEditingLimit(null); refresh(); toast.success("Limite salvo"); } catch { toast.error("Não foi possível salvar o limite."); } }}>Salvar limite</Button></DialogFooter></DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Criar chave de API</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Nome</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cliente Acme" /></div>
            <KeyPlanField value={planCode} onChange={setPlanCode} disabled={createMutation.isPending} />
            <div className="space-y-2">
              <Label>Permissões</Label>
              {SCOPES.map((s) => (
                <label key={s.id} className="flex items-center justify-between text-sm">
                  {s.label}
                  <Switch checked={scopes.includes(s.id)} onCheckedChange={(v) => setScopes(v ? [...scopes, s.id] : scopes.filter((x) => x !== s.id))} />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2"><Label>Limite (req/min)</Label><Input type="number" min={1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></div>
              <div className="space-y-2"><Label>Expira em</Label><Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} /></div>
            </div>
            <div className="space-y-2"><Label>Limite total de tokens</Label><Input type="number" min={0} step={1} value={limit} onChange={(event) => setLimit(event.target.value)} placeholder="Sem limite" /><TokenPresets value={limit} onPick={setLimit} /></div>
          </div>
          <DialogFooter><Button onClick={onCreate} disabled={!name.trim() || !planCode || createMutation.isPending}>{createMutation.isPending ? "Gerando…" : "Gerar chave"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!shown} onOpenChange={(o) => !o && setShown(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copie sua chave agora</DialogTitle>
            <DialogDescription>Por segurança ela não será mostrada de novo.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input readOnly value={shown ?? ""} className="font-mono text-xs" />
            <Button size="icon" aria-label="Copiar" onClick={() => { navigator.clipboard.writeText(shown ?? ""); toast.success("Copiada"); }}><Copy /></Button>
          </div>
          <Textarea readOnly value={buildClientMessage(shown ?? "")} className="h-72 font-mono text-xs" aria-label="Mensagem para o cliente" />
          <Button onClick={() => { navigator.clipboard.writeText(buildClientMessage(shown ?? "")); toast.success("Mensagem copiada"); }}><Copy /> Copiar mensagem para o cliente</Button>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.type === "reset" ? "Resetar" : confirm?.type === "revoke" ? "Revogar" : "Excluir"} "{confirm?.name}"?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.type === "reset" ? "A chave atual para de funcionar e uma nova é gerada." : confirm?.type === "revoke" ? "A chave para de funcionar imediatamente. Você pode resetá-la depois." : "A chave será apagada permanentemente."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirm}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export function Empty({ text }: { text: string }) {
  return <div className="rounded-lg border border-dashed p-8 text-center font-mono text-sm text-muted-foreground">{text}</div>;
}

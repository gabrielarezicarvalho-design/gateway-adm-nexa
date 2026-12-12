import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { KEY_PLAN_OPTIONS, keyPlanSchema, keyPlanDailyLimit, modelsForKeyPlan, type KeyPlanCode } from "@/lib/key-plans";
import { updateKeyPlan } from "@/lib/gateway.functions";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface KeyPlanFieldProps {
  value: KeyPlanCode | "";
  onChange: (value: KeyPlanCode) => void;
  disabled?: boolean;
}

export function KeyPlanField({ value, onChange, disabled = false }: KeyPlanFieldProps) {
  const { data: combos = [], isPending, isError } = useQuery({
    queryKey: ["key-plan-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase.from("model_combos").select("name, enabled");
      if (error) throw error;
      return data;
    },
  });
  const models = modelsForKeyPlan(value, combos);
  const dailyLimit = keyPlanDailyLimit(value);
  return (
    <div className="space-y-2">
      <Label htmlFor="key-plan">Plano da chave</Label>
      <Select value={value} disabled={disabled} onValueChange={(next) => onChange(keyPlanSchema.parse(next))}>
        <SelectTrigger id="key-plan"><SelectValue placeholder="Escolha o plano" /></SelectTrigger>
        <SelectContent>{KEY_PLAN_OPTIONS.map((option) => <SelectItem key={option.code} value={option.code}>{option.label}</SelectItem>)}</SelectContent>
      </Select>
      {value && <p className="break-words text-xs text-muted-foreground">
        {isPending ? "Consultando modelos ativos…" : isError ? "Não foi possível consultar os modelos ativos." : models.length ? `Modelos ativos deste plano: ${models.join(", ")}.` : "Nenhum modelo deste plano está ativo no momento."}
      </p>}
      <p className="text-xs text-muted-foreground">{dailyLimit === null ? "Tokens usa o limite total acumulado da chave, sem renovação." : `${dailyLimit.toLocaleString("pt-BR")} tokens por ciclo de 24 horas. Saldo restante continua sem acúmulo e renova assim que acabar.`} A chave só aceita modelos ativos do plano. Histórico, credencial e validade são preservados.</p>
    </div>
  );
}

export interface KeyPlanDialogProps {
  apiKey: { id: string; name: string; plan_code: string };
  onClose: () => void;
}

export function KeyPlanDialog({ apiKey, onClose }: KeyPlanDialogProps) {
  const [planCode, setPlanCode] = useState<KeyPlanCode | "">(() => keyPlanSchema.safeParse(apiKey.plan_code).data ?? "");
  const save = useServerFn(updateKeyPlan);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: save,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["api_keys"] });
      await queryClient.invalidateQueries({ queryKey: ["key-statistics"] });
      toast.success("Plano da chave salvo");
      onClose();
    },
    onError: () => toast.error("Não foi possível salvar o plano da chave."),
  });
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Plano de {apiKey.name}</DialogTitle><DialogDescription>Aplique os modelos e a franquia do plano sem apagar o consumo. Trocar entre planos com franquia não reinicia o ciclo nem muda a validade.</DialogDescription></DialogHeader>
        <KeyPlanField value={planCode} onChange={setPlanCode} disabled={mutation.isPending} />
        <DialogFooter><Button disabled={!planCode || mutation.isPending} onClick={() => { if (planCode) mutation.mutate({ data: { id: apiKey.id, planCode } }); }}>{mutation.isPending ? "Salvando…" : "Salvar plano"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { KEY_PLAN_OPTIONS, keyPlanSchema, modelsForKeyPlan, type KeyPlanCode } from "@/lib/key-plans";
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
      <p className="text-xs text-muted-foreground">A chave só lista e aceita os modelos ativos incluídos no plano escolhido. Esta seleção não altera limites de tokens ou validade.</p>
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
      toast.success("Plano da chave salvo");
      onClose();
    },
    onError: () => toast.error("Não foi possível salvar o plano da chave."),
  });
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Plano de {apiKey.name}</DialogTitle><DialogDescription>Altere apenas os modelos disponíveis para esta chave, sem resetar seu consumo ou sua credencial.</DialogDescription></DialogHeader>
        <KeyPlanField value={planCode} onChange={setPlanCode} disabled={mutation.isPending} />
        <DialogFooter><Button disabled={!planCode || mutation.isPending} onClick={() => { if (planCode) mutation.mutate({ data: { id: apiKey.id, planCode } }); }}>{mutation.isPending ? "Salvando…" : "Salvar plano"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { passwordChangeSchema } from "@/lib/password-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function PasswordChange() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function clear() { setCurrentPassword(""); setPassword(""); setConfirmation(""); setError(""); }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const parsed = passwordChangeSchema.safeParse({ currentPassword, password, confirmation });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Confira os campos."); return; }
    setBusy(true);
    try {
      const { error: failure } = await supabase.auth.updateUser({ password: parsed.data.password, current_password: parsed.data.currentPassword });
      if (failure) {
        setError(failure.code === "weak_password" ? "Esta senha é fraca ou conhecida em vazamentos. Escolha uma senha mais forte." : "Não foi possível trocar a senha. Confira a senha atual e tente novamente.");
        return;
      }
      clear(); setOpen(false); toast.success("Senha alterada com sucesso.");
    } catch { setError("Não foi possível trocar a senha. Tente novamente."); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="ghost" size="sm" onClick={() => setOpen(true)}><LockKeyhole /> <span className="hidden sm:inline">Trocar senha</span><span className="sr-only sm:hidden">Trocar senha</span></Button>
    <Dialog open={open} onOpenChange={(value) => { if (busy) return; setOpen(value); if (!value) clear(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Trocar senha</DialogTitle><DialogDescription>Atualize a senha da sua conta.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="current-password">Senha atual</Label><Input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="confirm-password">Confirmar nova senha</Label><Input id="confirm-password" type="password" autoComplete="new-password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Salvando…" : "Salvar senha"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
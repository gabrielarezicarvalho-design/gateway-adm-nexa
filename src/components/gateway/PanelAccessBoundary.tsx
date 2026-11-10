import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { checkPanelAccess } from "@/lib/panel-access.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function PanelAccessBoundary({ children }: { children: ReactNode }) {
  const check = useServerFn(checkPanelAccess);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, isPending, isError } = useQuery({ queryKey: ["panel-access"], queryFn: () => check(), retry: false });
  if (isPending) return <main className="grid-bg grid min-h-screen place-items-center text-muted-foreground">Verificando acesso…</main>;
  if (isError || !data?.allowed) return (
    <main className="grid-bg flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-2xl font-bold">Acesso restrito</h1>
      <p className="text-muted-foreground">Esta conta não está autorizada a acessar o painel.</p>
      <Button onClick={async () => {
        await queryClient.cancelQueries(); queryClient.clear();
        await supabase.auth.signOut();
        navigate({ to: "/auth", replace: true });
      }}>Sair</Button>
    </main>
  );
  return children;
}
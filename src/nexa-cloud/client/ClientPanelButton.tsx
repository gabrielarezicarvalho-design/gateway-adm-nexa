import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkPanelAccess } from "@/lib/panel-access.functions";
import { useLang } from "@/nexa-cloud/lib/i18n";

export function ClientPanelButton({ userId }: { userId: string }) {
  const check = useServerFn(checkPanelAccess);
  const { t } = useLang();
  const { data, isFetching, isError } = useQuery({
    queryKey: ["client-panel-access", userId],
    queryFn: () => check(),
    retry: false,
    staleTime: 0,
  });
  if (!data?.allowed || isFetching || isError) return null;
  return <Button variant="ghost" asChild><Link to="/painel"><ShieldCheck />{t("Painel admin")}</Link></Button>;
}
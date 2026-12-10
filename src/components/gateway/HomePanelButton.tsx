import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { checkHomePanelAccess } from "@/lib/panel-access.functions";

export function HomePanelButton() {
  const check = useServerFn(checkHomePanelAccess);
  const { data, isFetching } = useQuery({
    queryKey: ["home-panel-access"],
    queryFn: async () => {
      try {
        return await check();
      } catch {
        // Signed-out visitors and failed checks must never receive an active link.
        return { allowed: false };
      }
    },
    retry: false,
  });

  if (!data?.allowed || isFetching) {
    return <Button disabled size="lg" variant="secondary" className="font-mono text-muted-foreground">Em breve</Button>;
  }
  return (
    <Button asChild size="lg" className="font-mono">
      <Link to="/painel">&gt; abrir painel</Link>
    </Button>
  );
}
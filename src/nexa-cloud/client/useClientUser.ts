import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Presentation-only session state; server functions verify the caller again. */
export function useClientUser() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  useEffect(() => {
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") qc.removeQueries({ queryKey: ["client-dashboard"] });
    });
    void supabase.auth.getSession().then(({ data: s }) => { if (active) { setUser(s.session?.user ?? null); setReady(true); } });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [qc]);
  return { user, ready };
}

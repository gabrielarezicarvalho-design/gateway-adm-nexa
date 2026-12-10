CREATE TABLE public.api_key_ips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  ip text NOT NULL,
  requests_count bigint NOT NULL DEFAULT 1,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (api_key_id, ip)
);
CREATE INDEX api_key_ips_user_idx ON public.api_key_ips (user_id, last_seen_at DESC);
ALTER TABLE public.api_key_ips ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_key_ips FROM anon, authenticated;
GRANT SELECT ON public.api_key_ips TO authenticated;
GRANT ALL ON public.api_key_ips TO service_role;
CREATE POLICY "Owners read key ips" ON public.api_key_ips FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT public.has_panel_access()));

CREATE OR REPLACE FUNCTION public.record_api_key_ip(p_key_id uuid, p_user_id uuid, p_ip text)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  INSERT INTO public.api_key_ips (api_key_id, user_id, ip)
  SELECT k.id, k.user_id, left(p_ip, 64) FROM public.api_keys k WHERE k.id = p_key_id AND k.user_id = p_user_id
  ON CONFLICT (api_key_id, ip) DO UPDATE SET requests_count = api_key_ips.requests_count + 1, last_seen_at = now();
$$;
REVOKE ALL ON FUNCTION public.record_api_key_ip(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_api_key_ip(uuid, uuid, text) TO service_role;
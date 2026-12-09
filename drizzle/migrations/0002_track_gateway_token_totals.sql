CREATE TABLE public.token_usage_totals (
 user_id uuid PRIMARY KEY,
 input_tokens bigint NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
 output_tokens bigint NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
 total_tokens bigint NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
 started_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.token_usage_totals TO authenticated;
GRANT ALL ON public.token_usage_totals TO service_role;
ALTER TABLE public.token_usage_totals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read token totals" ON public.token_usage_totals FOR SELECT TO authenticated USING (user_id = (select auth.uid()) AND (select public.has_panel_access()));
CREATE FUNCTION public.record_token_usage(p_user_id uuid, p_input bigint, p_output bigint, p_total bigint) RETURNS void LANGUAGE sql SET search_path = public AS $$
 INSERT INTO public.token_usage_totals (user_id,input_tokens,output_tokens,total_tokens) VALUES (p_user_id,p_input,p_output,p_total)
 ON CONFLICT (user_id) DO UPDATE SET input_tokens = token_usage_totals.input_tokens + EXCLUDED.input_tokens, output_tokens = token_usage_totals.output_tokens + EXCLUDED.output_tokens, total_tokens = token_usage_totals.total_tokens + EXCLUDED.total_tokens, updated_at = now();
$$;
REVOKE ALL ON FUNCTION public.record_token_usage(uuid,bigint,bigint,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_token_usage(uuid,bigint,bigint,bigint) TO service_role;
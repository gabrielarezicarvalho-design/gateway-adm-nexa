CREATE TABLE public.token_usage_daily (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 usage_date date NOT NULL,
 input_tokens bigint NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
 output_tokens bigint NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
 total_tokens bigint NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (user_id, usage_date)
);
GRANT SELECT ON public.token_usage_daily TO authenticated;
GRANT ALL ON public.token_usage_daily TO service_role;
ALTER TABLE public.token_usage_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read daily token usage" ON public.token_usage_daily FOR SELECT TO authenticated
 USING (user_id = (SELECT auth.uid()) AND (SELECT public.has_panel_access()));
COMMENT ON TABLE public.token_usage_daily IS 'Real usage recorded from creation onward, grouped by America/Sao_Paulo calendar date; no historical backfill.';
CREATE FUNCTION public.capture_daily_token_usage() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
 v_input bigint;
 v_output bigint;
 v_total bigint;
BEGIN
 IF TG_OP = 'INSERT' THEN
  v_input := NEW.input_tokens;
  v_output := NEW.output_tokens;
  v_total := NEW.total_tokens;
 ELSE
  v_input := NEW.input_tokens - OLD.input_tokens;
  v_output := NEW.output_tokens - OLD.output_tokens;
  v_total := NEW.total_tokens - OLD.total_tokens;
 END IF;
 IF v_total <= 0 OR v_input < 0 OR v_output < 0 THEN RETURN NEW; END IF;
 INSERT INTO public.token_usage_daily (user_id, usage_date, input_tokens, output_tokens, total_tokens)
 VALUES (NEW.user_id, (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date, v_input, v_output, v_total)
 ON CONFLICT (user_id, usage_date) DO UPDATE SET
 input_tokens = token_usage_daily.input_tokens + EXCLUDED.input_tokens,
 output_tokens = token_usage_daily.output_tokens + EXCLUDED.output_tokens,
 total_tokens = token_usage_daily.total_tokens + EXCLUDED.total_tokens,
 updated_at = statement_timestamp();
 RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.capture_daily_token_usage() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_daily_token_usage() TO service_role;
CREATE TRIGGER capture_daily_token_usage AFTER INSERT OR UPDATE ON public.token_usage_totals
 FOR EACH ROW EXECUTE FUNCTION public.capture_daily_token_usage();
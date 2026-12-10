REVOKE ALL ON public.token_usage_daily FROM anon, authenticated;
GRANT SELECT ON public.token_usage_daily TO authenticated;
GRANT ALL ON public.token_usage_daily TO service_role;
CREATE TABLE public.gateway_request_failures (
 log_id uuid PRIMARY KEY REFERENCES public.gateway_request_logs(id) ON DELETE CASCADE,
 cause text NOT NULL CHECK (length(cause) <= 2000),
 raw_response text CHECK (length(raw_response) <= 16384),
 truncated boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.gateway_request_failures TO authenticated;
GRANT ALL ON public.gateway_request_failures TO service_role;
ALTER TABLE public.gateway_request_failures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners with panel access read failure details" ON public.gateway_request_failures FOR SELECT TO authenticated USING (
 (SELECT public.has_panel_access()) AND EXISTS (SELECT 1 FROM public.gateway_request_logs l WHERE l.id = log_id AND l.user_id = (SELECT auth.uid()) AND l.deleted_at IS NULL)
);
COMMENT ON TABLE public.gateway_request_failures IS 'Bounded masked failure evidence for new gateway attempts; no request payloads or credentials.';
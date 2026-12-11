CREATE TABLE public.gateway_request_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL,
 api_key_id uuid REFERENCES public.api_keys(id) ON DELETE SET NULL,
 connection_id uuid REFERENCES public.connections(id) ON DELETE SET NULL,
 client_name text NOT NULL, provider_name text NOT NULL, model text NOT NULL, provider_model text NOT NULL,
 endpoint text NOT NULL, state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','completed','failed','cancelled')),
 http_status integer CHECK (http_status BETWEEN 100 AND 599), duration_ms integer CHECK (duration_ms >= 0),
 input_tokens bigint CHECK (input_tokens >= 0), output_tokens bigint CHECK (output_tokens >= 0),
 cache_read_tokens bigint CHECK (cache_read_tokens >= 0), cache_creation_tokens bigint CHECK (cache_creation_tokens >= 0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
GRANT SELECT ON public.gateway_request_logs TO authenticated;
GRANT ALL ON public.gateway_request_logs TO service_role;
ALTER TABLE public.gateway_request_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read request logs" ON public.gateway_request_logs FOR SELECT TO authenticated USING (user_id = (select auth.uid()) AND (select public.has_panel_access()) AND deleted_at IS NULL);
CREATE INDEX gateway_request_logs_owner_recent ON public.gateway_request_logs(user_id, created_at DESC);
CREATE INDEX gateway_request_logs_key ON public.gateway_request_logs(api_key_id);
CREATE INDEX gateway_request_logs_connection ON public.gateway_request_logs(connection_id);

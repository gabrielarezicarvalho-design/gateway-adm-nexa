CREATE TABLE public.gateway_rate_windows (api_key_id uuid PRIMARY KEY REFERENCES public.api_keys(id) ON DELETE CASCADE, window_start timestamptz NOT NULL, requests integer NOT NULL);
GRANT ALL ON public.gateway_rate_windows TO service_role;
ALTER TABLE public.gateway_rate_windows ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX IF NOT EXISTS api_keys_hash_unique ON public.api_keys(key_hash);
CREATE OR REPLACE FUNCTION public.authorize_gateway_request(p_hash text, p_scope text, p_model text DEFAULT NULL, p_ip text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k public.api_keys%ROWTYPE; r public.ip_rules%ROWTYPE; client_ip inet; matches boolean; allowed boolean := false; hits integer; minute timestamptz := date_trunc('minute', now());
BEGIN
SELECT * INTO k FROM public.api_keys WHERE key_hash = p_hash FOR UPDATE;
IF NOT FOUND OR k.status <> 'active' OR k.revoked_at IS NOT NULL OR (k.expires_at IS NOT NULL AND k.expires_at <= now()) THEN RETURN jsonb_build_object('status',401,'message','Chave inválida, revogada ou expirada.'); END IF;
IF NOT (p_scope = ANY(k.scopes)) THEN RETURN jsonb_build_object('status',403,'message','Chave sem permissão para esta operação.'); END IF;
IF p_model IS NOT NULL AND cardinality(k.allowed_models) > 0 AND NOT (p_model = ANY(k.allowed_models)) THEN RETURN jsonb_build_object('status',403,'message','Modelo não permitido para esta chave.'); END IF;
BEGIN client_ip := p_ip::inet; EXCEPTION WHEN OTHERS THEN client_ip := NULL; END;
FOR r IN SELECT * FROM public.ip_rules WHERE user_id=k.user_id AND enabled AND (api_key_id IS NULL OR api_key_id=k.id) LOOP
BEGIN matches := client_ip IS NOT NULL AND client_ip <<= r.ip::inet; EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('status',403,'message','Regra de IP inválida.'); END;
IF matches AND r.rule_type = 'block' THEN RETURN jsonb_build_object('status',403,'message','IP bloqueado.'); END IF;
IF matches AND r.rule_type = 'allow' THEN allowed := true; END IF;
END LOOP;
IF k.ip_restricted AND NOT allowed THEN RETURN jsonb_build_object('status',403,'message','IP não autorizado.'); END IF;
IF k.rate_limit < 1 THEN RETURN jsonb_build_object('status',429,'message','Limite de requisições atingido.'); END IF;
INSERT INTO public.gateway_rate_windows VALUES(k.id,minute,1) ON CONFLICT(api_key_id) DO UPDATE SET window_start=minute, requests=CASE WHEN gateway_rate_windows.window_start=minute THEN gateway_rate_windows.requests+1 ELSE 1 END RETURNING requests INTO hits;
IF hits > k.rate_limit THEN RETURN jsonb_build_object('status',429,'message','Limite de requisições por minuto atingido.'); END IF;
UPDATE public.api_keys SET last_used_at=now() WHERE id=k.id;
RETURN jsonb_build_object('status',200,'id',k.id,'user_id',k.user_id,'allowed_models',k.allowed_models);
END;
$$;
REVOKE ALL ON FUNCTION public.authorize_gateway_request(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authorize_gateway_request(text,text,text,text) TO anon, service_role;
COMMENT ON FUNCTION public.authorize_gateway_request(text,text,text,text) IS 'Verifies a high-entropy gateway credential hash before returning minimal routing identity; enforces permissions, expiry, IP rules and atomic minute limits. Never returns upstream secrets.';
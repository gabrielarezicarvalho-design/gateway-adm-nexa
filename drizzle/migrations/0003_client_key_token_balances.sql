ALTER TABLE public.api_keys ADD COLUMN token_limit bigint CHECK (token_limit IS NULL OR token_limit >= 0);
CREATE TABLE public.api_key_usage (api_key_id uuid PRIMARY KEY REFERENCES public.api_keys(id) ON DELETE CASCADE, user_id uuid NOT NULL, input_tokens bigint NOT NULL DEFAULT 0 CHECK(input_tokens >= 0), output_tokens bigint NOT NULL DEFAULT 0 CHECK(output_tokens >= 0), total_tokens bigint NOT NULL DEFAULT 0 CHECK(total_tokens >= 0), messages_count bigint NOT NULL DEFAULT 0, started_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.api_key_usage TO authenticated;
GRANT ALL ON public.api_key_usage TO service_role;
ALTER TABLE public.api_key_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read key usage" ON public.api_key_usage FOR SELECT TO authenticated USING ((select auth.uid()) = user_id AND (select public.has_panel_access()));
CREATE INDEX api_key_usage_user_id_idx ON public.api_key_usage(user_id);
CREATE OR REPLACE FUNCTION public.has_panel_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'); $$;
CREATE FUNCTION public.record_api_key_usage(p_key_id uuid, p_user_id uuid, p_input bigint, p_output bigint, p_total bigint) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF p_input < 0 OR p_output < 0 OR p_total <= 0 THEN RETURN; END IF;
IF NOT EXISTS(SELECT 1 FROM public.api_keys WHERE id=p_key_id AND user_id=p_user_id) THEN RETURN; END IF;
INSERT INTO public.api_key_usage(api_key_id,user_id,input_tokens,output_tokens,total_tokens,messages_count) VALUES(p_key_id,p_user_id,p_input,p_output,p_total,1)
ON CONFLICT(api_key_id) DO UPDATE SET input_tokens=api_key_usage.input_tokens+EXCLUDED.input_tokens, output_tokens=api_key_usage.output_tokens+EXCLUDED.output_tokens,total_tokens=api_key_usage.total_tokens+EXCLUDED.total_tokens,messages_count=api_key_usage.messages_count+1,updated_at=now();
PERFORM public.record_token_usage(p_user_id,p_input,p_output,p_total);
END; $$;
REVOKE ALL ON FUNCTION public.record_api_key_usage(uuid,uuid,bigint,bigint,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_api_key_usage(uuid,uuid,bigint,bigint,bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.authorize_gateway_request(p_hash text, p_scope text, p_model text DEFAULT NULL, p_ip text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k public.api_keys%ROWTYPE; r public.ip_rules%ROWTYPE; u public.api_key_usage%ROWTYPE; client_ip inet; matches boolean; allowed boolean := false; hits integer; minute timestamptz := date_trunc('minute', now());
BEGIN
SELECT * INTO k FROM public.api_keys WHERE key_hash=p_hash FOR UPDATE;
IF NOT FOUND OR k.status <> 'active' OR k.revoked_at IS NOT NULL OR (k.expires_at IS NOT NULL AND k.expires_at <= now()) THEN RETURN jsonb_build_object('status',401,'message','Chave inválida, revogada ou expirada.'); END IF;
IF NOT(p_scope=ANY(k.scopes)) THEN RETURN jsonb_build_object('status',403,'message','Chave sem permissão para esta operação.'); END IF;
IF p_model IS NOT NULL AND cardinality(k.allowed_models)>0 AND NOT(p_model=ANY(k.allowed_models)) THEN RETURN jsonb_build_object('status',403,'message','Modelo não permitido para esta chave.'); END IF;
BEGIN client_ip:=p_ip::inet; EXCEPTION WHEN OTHERS THEN client_ip:=NULL; END;
FOR r IN SELECT * FROM public.ip_rules WHERE user_id=k.user_id AND enabled AND (api_key_id IS NULL OR api_key_id=k.id) LOOP
BEGIN matches:=client_ip IS NOT NULL AND client_ip <<= r.ip::inet; EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('status',403,'message','Regra de IP inválida.'); END;
IF matches AND r.rule_type='block' THEN RETURN jsonb_build_object('status',403,'message','IP bloqueado.'); END IF;
IF matches AND r.rule_type='allow' THEN allowed:=true; END IF;
END LOOP;
IF k.ip_restricted AND NOT allowed THEN RETURN jsonb_build_object('status',403,'message','IP não autorizado.'); END IF;
SELECT * INTO u FROM public.api_key_usage WHERE api_key_id=k.id;
IF p_scope <> 'models' AND k.token_limit IS NOT NULL AND coalesce(u.total_tokens,0)>=k.token_limit THEN RETURN jsonb_build_object('status',429,'message','Saldo de tokens esgotado. Solicite uma recarga à administração.'); END IF;
IF k.rate_limit<1 THEN RETURN jsonb_build_object('status',429,'message','Limite de requisições atingido.'); END IF;
INSERT INTO public.gateway_rate_windows VALUES(k.id,minute,1) ON CONFLICT(api_key_id) DO UPDATE SET window_start=minute,requests=CASE WHEN gateway_rate_windows.window_start=minute THEN gateway_rate_windows.requests+1 ELSE 1 END RETURNING requests INTO hits;
IF hits>k.rate_limit THEN RETURN jsonb_build_object('status',429,'message','Limite de requisições por minuto atingido.'); END IF;
UPDATE public.api_keys SET last_used_at=now() WHERE id=k.id;
RETURN jsonb_build_object('status',200,'id',k.id,'user_id',k.user_id,'allowed_models',k.allowed_models,'balance',jsonb_build_object('token_limit',k.token_limit,'total_tokens',coalesce(u.total_tokens,0),'input_tokens',coalesce(u.input_tokens,0),'output_tokens',coalesce(u.output_tokens,0),'messages_count',coalesce(u.messages_count,0),'remaining_tokens',CASE WHEN k.token_limit IS NULL THEN NULL ELSE greatest(0,k.token_limit-coalesce(u.total_tokens,0)) END,'expires_at',k.expires_at,'last_used_at',k.last_used_at,'started_at',u.started_at,'checked_at',now()));
END; $$;
REVOKE ALL ON FUNCTION public.authorize_gateway_request(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authorize_gateway_request(text,text,text,text) TO anon,authenticated,service_role;
ALTER TABLE public.api_keys
  ADD COLUMN max_concurrent integer;

ALTER TABLE public.api_keys
  ADD CONSTRAINT api_keys_max_concurrent_check
  CHECK (max_concurrent IS NULL OR max_concurrent > 0);

CREATE TABLE public.gateway_request_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '5 minutes')
);

GRANT ALL ON public.gateway_request_leases TO service_role;

ALTER TABLE public.gateway_request_leases ENABLE ROW LEVEL SECURITY;

CREATE INDEX gateway_request_leases_key_expiry_idx
  ON public.gateway_request_leases (api_key_id, expires_at);

UPDATE public.api_keys
SET max_concurrent = 5
WHERE id = '336b05e7-fb14-4bb0-a2c6-1d4794d681ff'
  AND name = 'Nader Habid';

CREATE OR REPLACE FUNCTION public.authorize_gateway_request(p_hash text, p_scope text, p_model text DEFAULT NULL::text, p_ip text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  k public.api_keys%ROWTYPE;
  r public.ip_rules%ROWTYPE;
  u public.api_key_usage%ROWTYPE;
  client_ip inet;
  matches boolean;
  allowed boolean := false;
  hits integer;
  minute timestamptz := date_trunc('minute', now());
  day_limit bigint;
  day_used bigint := 0;
  effective_limit bigint;
  effective_used bigint;
  rpm integer;
  today date := (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  active_requests integer;
  lease_id uuid;
BEGIN
  SELECT * INTO k FROM public.api_keys WHERE key_hash = p_hash FOR UPDATE;
  IF NOT FOUND OR k.status <> 'active' OR k.revoked_at IS NOT NULL OR (k.expires_at IS NOT NULL AND k.expires_at <= now()) THEN
    RETURN jsonb_build_object('status', 401, 'message', 'Chave inválida, revogada ou expirada.');
  END IF;
  IF NOT (p_scope = ANY(k.scopes)) THEN
    RETURN jsonb_build_object('status', 403, 'message', 'Chave sem permissão para esta operação.');
  END IF;
  IF p_model IS NOT NULL AND cardinality(k.allowed_models) > 0 AND NOT (p_model = ANY(k.allowed_models)) THEN
    RETURN jsonb_build_object('status', 403, 'message', 'Modelo não permitido para esta chave.');
  END IF;
  BEGIN client_ip := p_ip::inet; EXCEPTION WHEN OTHERS THEN client_ip := NULL; END;
  FOR r IN SELECT * FROM public.ip_rules WHERE user_id = k.user_id AND enabled AND (api_key_id IS NULL OR api_key_id = k.id) LOOP
    BEGIN matches := client_ip IS NOT NULL AND client_ip <<= r.ip::inet; EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('status', 403, 'message', 'Regra de IP inválida.'); END;
    IF matches AND r.rule_type = 'block' THEN RETURN jsonb_build_object('status', 403, 'message', 'IP bloqueado.'); END IF;
    IF matches AND r.rule_type = 'allow' THEN allowed := true; END IF;
  END LOOP;
  IF k.ip_restricted AND NOT allowed THEN
    RETURN jsonb_build_object('status', 403, 'message', 'IP não autorizado.');
  END IF;
  SELECT * INTO u FROM public.api_key_usage WHERE api_key_id = k.id AND user_id = k.user_id;
  day_limit := public.key_plan_daily_limit(k.plan_code);
  IF k.plan_code <> 'tokens' AND day_limit IS NULL THEN
    RETURN jsonb_build_object('status', 403, 'message', 'Plano não reconhecido.');
  END IF;
  SELECT coalesce(total_tokens, 0) INTO day_used FROM public.api_key_usage_daily WHERE api_key_id = k.id AND user_id = k.user_id AND usage_date = today;
  day_used := coalesce(day_used, 0);
  effective_limit := CASE WHEN k.plan_code = 'tokens' THEN k.token_limit ELSE day_limit END;
  effective_used := CASE WHEN k.plan_code = 'tokens' THEN coalesce(u.total_tokens, 0) ELSE day_used END;
  IF p_scope <> 'models' AND effective_limit IS NOT NULL AND effective_used >= effective_limit THEN
    RETURN jsonb_build_object('status', 429, 'message', CASE WHEN k.plan_code = 'tokens' THEN 'Saldo de tokens esgotado. Solicite uma recarga à administração.' ELSE 'Franquia diária esgotada. O saldo renova à meia-noite de Brasília.' END);
  END IF;
  rpm := least(k.rate_limit, coalesce(public.key_plan_request_limit(k.plan_code), k.rate_limit));
  IF rpm < 1 THEN RETURN jsonb_build_object('status', 429, 'message', 'Limite de requisições atingido.'); END IF;
  INSERT INTO public.gateway_rate_windows VALUES(k.id, minute, 1)
    ON CONFLICT(api_key_id) DO UPDATE SET window_start = minute,
      requests = CASE WHEN gateway_rate_windows.window_start = minute THEN gateway_rate_windows.requests + 1 ELSE 1 END
    RETURNING requests INTO hits;
  IF hits > rpm THEN RETURN jsonb_build_object('status', 429, 'message', 'Limite de requisições por minuto atingido.'); END IF;

  IF p_scope <> 'models' AND k.max_concurrent IS NOT NULL THEN
    DELETE FROM public.gateway_request_leases WHERE api_key_id = k.id AND expires_at <= now();
    SELECT count(*) INTO active_requests FROM public.gateway_request_leases WHERE api_key_id = k.id;
    IF active_requests >= k.max_concurrent THEN
      RETURN jsonb_build_object('status', 429, 'message', 'Limite de ' || k.max_concurrent || ' requisições simultâneas atingido. Aguarde uma resposta terminar e tente novamente.');
    END IF;
    INSERT INTO public.gateway_request_leases (api_key_id, user_id) VALUES (k.id, k.user_id) RETURNING id INTO lease_id;
  END IF;

  UPDATE public.api_keys SET last_used_at = now() WHERE id = k.id;
  RETURN jsonb_build_object(
    'status', 200, 'id', k.id, 'user_id', k.user_id, 'allowed_models', k.allowed_models, 'lease_id', lease_id,
    'balance', jsonb_build_object(
      'plan_code', k.plan_code, 'balance_period', CASE WHEN k.plan_code = 'tokens' THEN 'cumulative' ELSE 'daily' END,
      'token_limit', effective_limit, 'total_tokens', coalesce(u.total_tokens, 0), 'input_tokens', coalesce(u.input_tokens, 0),
      'output_tokens', coalesce(u.output_tokens, 0), 'messages_count', coalesce(u.messages_count, 0), 'daily_total_tokens', day_used,
      'remaining_tokens', CASE WHEN effective_limit IS NULL THEN NULL ELSE greatest(0, effective_limit - effective_used) END,
      'resets_at', CASE WHEN day_limit IS NULL THEN NULL ELSE ((today + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') END,
      'expires_at', k.expires_at, 'last_used_at', k.last_used_at, 'started_at', u.started_at, 'checked_at', now()
    )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.release_gateway_request_slot(p_lease_id uuid, p_key_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  DELETE FROM public.gateway_request_leases WHERE id = p_lease_id AND api_key_id = p_key_id;
$function$;

REVOKE ALL ON FUNCTION public.release_gateway_request_slot(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_gateway_request_slot(uuid, uuid) TO service_role;
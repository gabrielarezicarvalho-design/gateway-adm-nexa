ALTER TABLE public.api_keys
  ADD COLUMN allowance_cycle_started_at timestamptz,
  ADD COLUMN allowance_cycle_tokens bigint NOT NULL DEFAULT 0;

ALTER TABLE public.api_keys
  ADD CONSTRAINT api_keys_allowance_cycle_tokens_nonnegative CHECK (allowance_cycle_tokens >= 0);

COMMENT ON COLUMN public.api_keys.allowance_cycle_started_at IS 'Início do ciclo de franquia de 24 horas; saldo não utilizado permanece após o prazo até ser esgotado.';
COMMENT ON COLUMN public.api_keys.allowance_cycle_tokens IS 'Consumo real capturado no ciclo atual; nunca estimado a partir do histórico.';

UPDATE public.api_keys k
SET allowance_cycle_started_at = statement_timestamp(),
    allowance_cycle_tokens = COALESCE((
      SELECT d.total_tokens FROM public.api_key_usage_daily d
      WHERE d.api_key_id = k.id AND d.user_id = k.user_id
        AND d.usage_date = (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date
    ), 0)
WHERE k.plan_code <> 'tokens' AND public.key_plan_daily_limit(k.plan_code) IS NOT NULL;

CREATE OR REPLACE FUNCTION public.apply_key_plan_settings()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE cap integer;
BEGIN
  IF TG_OP='INSERT' OR NEW.plan_code IS DISTINCT FROM OLD.plan_code THEN
    cap:=public.key_plan_request_limit(NEW.plan_code);
    IF cap IS NOT NULL THEN NEW.rate_limit:=cap; END IF;
    IF NEW.plan_code <> 'tokens' AND public.key_plan_daily_limit(NEW.plan_code) IS NOT NULL
       AND (TG_OP='INSERT' OR OLD.plan_code='tokens' OR NEW.allowance_cycle_started_at IS NULL) THEN
      NEW.allowance_cycle_started_at:=statement_timestamp();
      NEW.allowance_cycle_tokens:=0;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.capture_key_daily_usage()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE
  v_input bigint;
  v_output bigint;
  v_total bigint;
  k public.api_keys%ROWTYPE;
  v_limit bigint;
  v_start timestamptz;
  v_used bigint;
BEGIN
  IF TG_OP='INSERT' THEN
    v_input:=NEW.input_tokens; v_output:=NEW.output_tokens; v_total:=NEW.total_tokens;
  ELSE
    v_input:=NEW.input_tokens-OLD.input_tokens;
    v_output:=NEW.output_tokens-OLD.output_tokens;
    v_total:=NEW.total_tokens-OLD.total_tokens;
  END IF;
  IF v_total<=0 OR v_input<0 OR v_output<0 THEN RETURN NEW; END IF;

  INSERT INTO public.api_key_usage_daily(api_key_id,user_id,usage_date,input_tokens,output_tokens,total_tokens)
  VALUES(NEW.api_key_id,NEW.user_id,(statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date,v_input,v_output,v_total)
  ON CONFLICT(api_key_id,usage_date) DO UPDATE SET
    input_tokens=api_key_usage_daily.input_tokens+EXCLUDED.input_tokens,
    output_tokens=api_key_usage_daily.output_tokens+EXCLUDED.output_tokens,
    total_tokens=api_key_usage_daily.total_tokens+EXCLUDED.total_tokens,
    updated_at=statement_timestamp();

  SELECT * INTO k FROM public.api_keys
  WHERE id=NEW.api_key_id AND user_id=NEW.user_id FOR UPDATE;
  IF NOT FOUND OR k.plan_code='tokens' THEN RETURN NEW; END IF;
  v_limit:=public.key_plan_daily_limit(k.plan_code);
  IF v_limit IS NULL THEN RETURN NEW; END IF;
  v_start:=COALESCE(k.allowance_cycle_started_at,statement_timestamp());
  v_used:=k.allowance_cycle_tokens+v_total;

  IF v_used>=v_limit AND statement_timestamp()>=v_start+interval '24 hours' THEN
    UPDATE public.api_keys SET allowance_cycle_started_at=statement_timestamp(),allowance_cycle_tokens=0
    WHERE id=k.id;
  ELSE
    UPDATE public.api_keys SET allowance_cycle_started_at=v_start,allowance_cycle_tokens=v_used
    WHERE id=k.id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.capture_key_daily_usage() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.capture_key_daily_usage() TO service_role;

CREATE OR REPLACE FUNCTION public.authorize_gateway_request(p_hash text, p_scope text, p_model text DEFAULT NULL::text, p_ip text DEFAULT NULL::text, p_acquire_slot boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
  cycle_end timestamptz;
  active_requests integer;
  lease_id uuid;
BEGIN
  SELECT * INTO k FROM public.api_keys WHERE key_hash = p_hash FOR UPDATE;
  IF NOT FOUND OR k.status <> 'active' OR k.revoked_at IS NOT NULL OR (k.expires_at IS NOT NULL AND k.expires_at <= now()) THEN
    RETURN jsonb_build_object('status', 401, 'message', 'Chave inválida, revogada ou expirada.');
  END IF;
  IF NOT (p_scope = ANY(k.scopes)) THEN RETURN jsonb_build_object('status', 403, 'message', 'Chave sem permissão para esta operação.'); END IF;
  IF p_model IS NOT NULL AND cardinality(k.allowed_models) > 0 AND NOT (p_model = ANY(k.allowed_models)) THEN RETURN jsonb_build_object('status', 403, 'message', 'Modelo não permitido para esta chave.'); END IF;
  BEGIN client_ip := p_ip::inet; EXCEPTION WHEN OTHERS THEN client_ip := NULL; END;
  FOR r IN SELECT * FROM public.ip_rules WHERE user_id = k.user_id AND enabled AND (api_key_id IS NULL OR api_key_id = k.id) LOOP
    BEGIN matches := client_ip IS NOT NULL AND client_ip <<= r.ip::inet; EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('status', 403, 'message', 'Regra de IP inválida.'); END;
    IF matches AND r.rule_type = 'block' THEN RETURN jsonb_build_object('status', 403, 'message', 'IP bloqueado.'); END IF;
    IF matches AND r.rule_type = 'allow' THEN allowed := true; END IF;
  END LOOP;
  IF k.ip_restricted AND NOT allowed THEN RETURN jsonb_build_object('status', 403, 'message', 'IP não autorizado.'); END IF;

  SELECT * INTO u FROM public.api_key_usage WHERE api_key_id = k.id AND user_id = k.user_id;
  day_limit := public.key_plan_daily_limit(k.plan_code);
  IF k.plan_code <> 'tokens' AND day_limit IS NULL THEN RETURN jsonb_build_object('status', 403, 'message', 'Plano não reconhecido.'); END IF;

  IF k.plan_code = 'tokens' THEN
    effective_limit := k.token_limit;
    effective_used := coalesce(u.total_tokens,0);
  ELSE
    IF k.allowance_cycle_started_at IS NULL THEN
      k.allowance_cycle_started_at:=statement_timestamp();
      k.allowance_cycle_tokens:=0;
      UPDATE public.api_keys SET allowance_cycle_started_at=k.allowance_cycle_started_at,allowance_cycle_tokens=0 WHERE id=k.id;
    END IF;
    cycle_end:=k.allowance_cycle_started_at+interval '24 hours';
    day_used:=k.allowance_cycle_tokens;
    IF day_used>=day_limit AND statement_timestamp()>=cycle_end THEN
      k.allowance_cycle_started_at:=cycle_end;
      k.allowance_cycle_tokens:=0;
      day_used:=0;
      UPDATE public.api_keys SET allowance_cycle_started_at=k.allowance_cycle_started_at,allowance_cycle_tokens=0 WHERE id=k.id;
      cycle_end:=k.allowance_cycle_started_at+interval '24 hours';
    END IF;
    effective_limit:=day_limit;
    effective_used:=day_used;
  END IF;

  IF p_scope <> 'models' AND effective_limit IS NOT NULL AND effective_used >= effective_limit THEN
    RETURN jsonb_build_object('status',429,'message',CASE WHEN k.plan_code='tokens' THEN 'Saldo de tokens esgotado. Solicite uma recarga à administração.' ELSE 'Franquia de 24 horas esgotada. Aguarde o horário de renovação para usar novamente.' END);
  END IF;

  rpm := least(k.rate_limit, coalesce(public.key_plan_request_limit(k.plan_code), k.rate_limit));
  IF rpm < 1 THEN RETURN jsonb_build_object('status', 429, 'message', 'Limite de requisições atingido.'); END IF;
  INSERT INTO public.gateway_rate_windows VALUES(k.id, minute, 1)
    ON CONFLICT(api_key_id) DO UPDATE SET window_start = minute,
      requests = CASE WHEN gateway_rate_windows.window_start = minute THEN gateway_rate_windows.requests + 1 ELSE 1 END
    RETURNING requests INTO hits;
  IF hits > rpm THEN RETURN jsonb_build_object('status', 429, 'message', 'Limite de requisições por minuto atingido.'); END IF;
  IF p_acquire_slot AND p_scope <> 'models' AND k.max_concurrent IS NOT NULL THEN
    DELETE FROM public.gateway_request_leases WHERE api_key_id = k.id AND expires_at <= now();
    SELECT count(*) INTO active_requests FROM public.gateway_request_leases WHERE api_key_id = k.id;
    IF active_requests >= k.max_concurrent THEN
      RETURN jsonb_build_object('status', 429, 'message', 'Limite de ' || k.max_concurrent || ' requisições simultâneas atingido. Aguarde uma resposta terminar e tente novamente.');
    END IF;
    INSERT INTO public.gateway_request_leases (api_key_id, user_id) VALUES (k.id, k.user_id) RETURNING id INTO lease_id;
  END IF;
  UPDATE public.api_keys SET last_used_at = now() WHERE id = k.id;
  RETURN jsonb_build_object(
    'status',200,'id',k.id,'user_id',k.user_id,'allowed_models',k.allowed_models,'lease_id',lease_id,
    'balance',jsonb_build_object(
      'plan_code',k.plan_code,'balance_period',CASE WHEN k.plan_code='tokens' THEN 'cumulative' ELSE 'daily' END,
      'token_limit',effective_limit,'total_tokens',coalesce(u.total_tokens,0),'input_tokens',coalesce(u.input_tokens,0),
      'output_tokens',coalesce(u.output_tokens,0),'messages_count',coalesce(u.messages_count,0),'daily_total_tokens',day_used,
      'remaining_tokens',CASE WHEN effective_limit IS NULL THEN NULL ELSE greatest(0,effective_limit-effective_used) END,
      'resets_at',CASE WHEN day_limit IS NULL THEN NULL ELSE cycle_end END,
      'expires_at',k.expires_at,'last_used_at',k.last_used_at,'started_at',u.started_at,'checked_at',now()
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.authorize_gateway_request(text,text,text,text,boolean) TO anon,authenticated,service_role;
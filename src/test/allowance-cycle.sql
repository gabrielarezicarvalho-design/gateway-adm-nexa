-- Run through the privileged database SQL tool. Every fixture rolls back.
BEGIN;
DO $$
DECLARE
  v_user uuid:=gen_random_uuid();
  v_key uuid;
  v_tokens uuid;
  v_result jsonb;
  v_start timestamptz;
  v_used bigint;
BEGIN
  INSERT INTO public.api_keys(user_id,name,key_prefix,key_hash,plan_code,rate_limit)
  VALUES(v_user,'TESTE CICLO','sk-nx-test','test-cycle-'||gen_random_uuid()::text,'cc_monthly_max',60)
  RETURNING id INTO v_key;

  PERFORM public.record_api_key_usage(v_key,v_user,10000000,15000000,25000000);
  v_result:=public.authorize_gateway_request((SELECT key_hash FROM public.api_keys WHERE id=v_key),'chat',NULL,NULL,false);
  IF (v_result->>'status')::int<>429 THEN RAISE EXCEPTION 'Franquia esgotada antes de 24h nao bloqueou: %',v_result; END IF;

  UPDATE public.api_keys SET allowance_cycle_started_at=statement_timestamp()-interval '25 hours',allowance_cycle_tokens=0 WHERE id=v_key;
  PERFORM public.record_api_key_usage(v_key,v_user,2000000,3000000,5000000);
  v_result:=public.authorize_gateway_request((SELECT key_hash FROM public.api_keys WHERE id=v_key),'chat',NULL,NULL,false);
  IF (v_result->>'status')::int<>200 OR (v_result->'balance'->>'remaining_tokens')::bigint<>20000000 THEN RAISE EXCEPTION 'Saldo restante apos 24h nao continuou: %',v_result; END IF;

  PERFORM public.record_api_key_usage(v_key,v_user,8000000,12000000,20000000);
  SELECT allowance_cycle_started_at,allowance_cycle_tokens INTO v_start,v_used FROM public.api_keys WHERE id=v_key;
  IF v_used<>0 OR v_start<statement_timestamp()-interval '1 minute' THEN RAISE EXCEPTION 'Esgotar apos 24h nao renovou imediatamente: % %',v_start,v_used; END IF;

  PERFORM public.record_api_key_usage(v_key,v_user,1000000,2000000,3000000);
  v_result:=public.authorize_gateway_request((SELECT key_hash FROM public.api_keys WHERE id=v_key),'chat',NULL,NULL,false);
  IF (v_result->>'status')::int<>200 OR (v_result->'balance'->>'remaining_tokens')::bigint<>22000000 THEN RAISE EXCEPTION 'Novo ciclo nao descontou consumo real: %',v_result; END IF;

  INSERT INTO public.api_keys(user_id,name,key_prefix,key_hash,plan_code,token_limit,rate_limit)
  VALUES(v_user,'TESTE TOKENS','sk-nx-test','test-tokens-'||gen_random_uuid()::text,'tokens',30000000,60)
  RETURNING id INTO v_tokens;
  PERFORM public.record_api_key_usage(v_tokens,v_user,5000000,7000000,12000000);
  v_result:=public.authorize_gateway_request((SELECT key_hash FROM public.api_keys WHERE id=v_tokens),'chat',NULL,NULL,false);
  IF (v_result->>'status')::int<>200 OR (v_result->'balance'->>'remaining_tokens')::bigint<>18000000 THEN RAISE EXCEPTION 'Pacote Tokens mudou: %',v_result; END IF;
END;
$$;
ROLLBACK;

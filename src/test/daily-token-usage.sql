-- Regression check: synthetic account only, all changes rolled back.
BEGIN;
DO $$
DECLARE
  test_user uuid := gen_random_uuid();
  test_key uuid := gen_random_uuid();
  today date := (statement_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  recorded bigint;
BEGIN
  INSERT INTO public.api_keys (id, user_id, name, key_prefix, key_hash)
  VALUES (test_key, test_user, 'daily-regression', 'test', gen_random_uuid()::text);
  INSERT INTO public.token_usage_daily (user_id, usage_date, total_tokens)
  VALUES (test_user, today - 1, 999);
  PERFORM public.record_token_usage(test_user, 70, 30, 100);
  PERFORM public.record_api_key_model_usage(test_key, test_user, 150, 100, 250, 'test-model');
  SELECT total_tokens INTO recorded FROM public.token_usage_daily WHERE user_id = test_user AND usage_date = today;
  IF recorded IS DISTINCT FROM 350 THEN RAISE EXCEPTION 'Daily usage must equal 350, got %', recorded; END IF;
  SELECT total_tokens INTO recorded FROM public.token_usage_totals WHERE user_id = test_user;
  IF recorded IS DISTINCT FROM 350 THEN RAISE EXCEPTION 'Owner total must equal 350, got %', recorded; END IF;
  SELECT total_tokens INTO recorded FROM public.token_usage_daily WHERE user_id = test_user AND usage_date = today - 1;
  IF recorded IS DISTINCT FROM 999 THEN RAISE EXCEPTION 'Yesterday must remain 999, got %', recorded; END IF;
  UPDATE public.token_usage_totals SET updated_at = now() WHERE user_id = test_user;
  SELECT total_tokens INTO recorded FROM public.token_usage_daily WHERE user_id = test_user AND usage_date = today;
  IF recorded IS DISTINCT FROM 350 THEN RAISE EXCEPTION 'Metadata update double-counted daily tokens'; END IF;
  IF has_table_privilege('authenticated', 'public.token_usage_daily', 'INSERT')
    OR has_table_privilege('authenticated', 'public.token_usage_daily', 'UPDATE') THEN
    RAISE EXCEPTION 'Authenticated users must not change daily counters';
  END IF;
END;
$$;
ROLLBACK;
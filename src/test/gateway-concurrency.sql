-- Verificação manual no banco: cinco vagas passam, a sexta é recusada e liberar uma permite outra.
DO $$
DECLARE
  owner_id uuid;
  test_key_id constant uuid := 'd13a45f4-48f2-4f24-938b-c64df8f840d1';
  test_hash constant text := encode(sha256('sk-nx-teste-concorrencia-nader'), 'hex');
  result jsonb;
  lease uuid;
BEGIN
  SELECT user_id INTO owner_id FROM public.api_keys WHERE id = '336b05e7-fb14-4bb0-a2c6-1d4794d681ff' AND name = 'Nader Habid' AND max_concurrent = 5 AND rate_limit = 15;
  IF owner_id IS NULL THEN RAISE EXCEPTION 'A chave Nader Habid deve ter 5 simultâneas e 15/min'; END IF;

  INSERT INTO public.api_keys (id, user_id, name, key_hash, key_prefix, scopes, plan_code, rate_limit, max_concurrent)
  VALUES (test_key_id, owner_id, 'TESTE CONCORRENCIA - REMOVER', test_hash, 'sk-nx-test', ARRAY['chat','models'], 'tokens', 15, 5);

  result := public.authorize_gateway_request(test_hash, 'models', 'claude-haiku-5-5', null, true);
  IF result->>'status' <> '200' OR result ? 'lease_id' AND result->>'lease_id' IS NOT NULL THEN RAISE EXCEPTION 'Catálogo não deveria ocupar vaga: %', result; END IF;
  FOR i IN 1..5 LOOP
    result := public.authorize_gateway_request(test_hash, 'chat', 'claude-haiku-5-5', null, true);
    IF result->>'status' <> '200' THEN RAISE EXCEPTION 'Chamada % deveria passar: %', i, result; END IF;
  END LOOP;
  result := public.authorize_gateway_request(test_hash, 'chat', 'claude-haiku-5-5', null, true);
  IF result->>'status' <> '429' THEN RAISE EXCEPTION 'A sexta chamada deveria ser recusada: %', result; END IF;

  SELECT id INTO lease FROM public.gateway_request_leases WHERE api_key_id = test_key_id ORDER BY created_at LIMIT 1;
  PERFORM public.release_gateway_request_slot(lease, test_key_id);
  result := public.authorize_gateway_request(test_hash, 'chat', 'claude-haiku-5-5', null, true);
  IF result->>'status' <> '200' THEN RAISE EXCEPTION 'A vaga liberada deveria permitir outra chamada: %', result; END IF;

  DELETE FROM public.gateway_request_leases WHERE api_key_id = test_key_id;
  DELETE FROM public.api_keys WHERE id = test_key_id;
EXCEPTION WHEN OTHERS THEN
  DELETE FROM public.gateway_request_leases WHERE api_key_id = test_key_id;
  DELETE FROM public.api_keys WHERE id = test_key_id;
  RAISE;
END $$;

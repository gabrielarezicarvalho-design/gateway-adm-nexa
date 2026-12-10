CREATE TABLE public.api_key_model_usage (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 model text NOT NULL CHECK(length(model) BETWEEN 1 AND 512),
 input_tokens bigint NOT NULL DEFAULT 0 CHECK(input_tokens>=0),
 output_tokens bigint NOT NULL DEFAULT 0 CHECK(output_tokens>=0),
 total_tokens bigint NOT NULL DEFAULT 0 CHECK(total_tokens>=0),
 messages_count bigint NOT NULL DEFAULT 0 CHECK(messages_count>=0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(api_key_id,model)
);
CREATE INDEX api_key_model_usage_user_idx ON public.api_key_model_usage(user_id);
GRANT SELECT ON public.api_key_model_usage TO authenticated;
GRANT ALL ON public.api_key_model_usage TO service_role;
ALTER TABLE public.api_key_model_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner admin reads model usage" ON public.api_key_model_usage FOR SELECT TO authenticated USING(auth.uid()=user_id AND public.has_panel_access() AND EXISTS(SELECT 1 FROM public.api_keys k WHERE k.id=api_key_id AND k.user_id=auth.uid()));
CREATE FUNCTION public.record_api_key_model_usage(p_key_id uuid,p_user_id uuid,p_input bigint,p_output bigint,p_total bigint,p_model text) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF p_input IS NULL OR p_output IS NULL OR p_total IS NULL OR p_input<0 OR p_output<0 OR p_total<=0 THEN RETURN; END IF;
 PERFORM 1 FROM public.api_keys WHERE id=p_key_id AND user_id=p_user_id FOR KEY SHARE;
 IF NOT FOUND THEN RETURN; END IF;
 PERFORM public.record_api_key_usage(p_key_id,p_user_id,p_input,p_output,p_total);
 IF p_model IS NULL OR length(trim(p_model))=0 OR length(p_model)>512 THEN RETURN; END IF;
 INSERT INTO public.api_key_model_usage(api_key_id,user_id,model,input_tokens,output_tokens,total_tokens,messages_count)
 VALUES(p_key_id,p_user_id,p_model,p_input,p_output,p_total,1)
 ON CONFLICT(api_key_id,model) DO UPDATE SET
 input_tokens=api_key_model_usage.input_tokens+EXCLUDED.input_tokens,
 output_tokens=api_key_model_usage.output_tokens+EXCLUDED.output_tokens,
 total_tokens=api_key_model_usage.total_tokens+EXCLUDED.total_tokens,
 messages_count=api_key_model_usage.messages_count+1,updated_at=now();
END; $$;
REVOKE ALL ON FUNCTION public.record_api_key_model_usage(uuid,uuid,bigint,bigint,bigint,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_api_key_model_usage(uuid,uuid,bigint,bigint,bigint,text) TO service_role;
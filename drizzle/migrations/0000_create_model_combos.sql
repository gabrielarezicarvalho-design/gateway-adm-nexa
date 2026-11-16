CREATE TABLE public.model_combos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  members jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(members) = 'array'),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.model_combos TO authenticated;
GRANT ALL ON public.model_combos TO service_role;
ALTER TABLE public.model_combos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own combos" ON public.model_combos FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "approved panel users" ON public.model_combos AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_panel_access()) WITH CHECK (public.has_panel_access());
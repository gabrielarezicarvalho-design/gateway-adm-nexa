CREATE TABLE public.model_aliases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  connection_id uuid NOT NULL REFERENCES public.connections(id) ON DELETE CASCADE,
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.model_aliases TO authenticated;
GRANT ALL ON public.model_aliases TO service_role;
ALTER TABLE public.model_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own aliases" ON public.model_aliases FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "approved panel users" ON public.model_aliases AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_panel_access()) WITH CHECK (public.has_panel_access());
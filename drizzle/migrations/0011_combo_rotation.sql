ALTER TABLE public.model_combos ADD COLUMN IF NOT EXISTS rotate boolean NOT NULL DEFAULT false;
ALTER TABLE public.model_combos ADD COLUMN IF NOT EXISTS rotation_cursor bigint NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.next_combo_rotation(p_combo_id uuid)
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.model_combos SET rotation_cursor = rotation_cursor + 1
  WHERE id = p_combo_id
  RETURNING rotation_cursor - 1;
$$;
REVOKE ALL ON FUNCTION public.next_combo_rotation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.next_combo_rotation(uuid) TO service_role;
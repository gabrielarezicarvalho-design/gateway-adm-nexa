CREATE TABLE public.api_key_secrets (
  api_key_id uuid PRIMARY KEY REFERENCES public.api_keys(id) ON DELETE CASCADE,
  ciphertext text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.api_key_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_key_secrets FROM anon, authenticated;
GRANT ALL ON public.api_key_secrets TO service_role;
ALTER TABLE public.api_keys ADD COLUMN IF NOT EXISTS client_email text;
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_client_email_format CHECK (client_email IS NULL OR (char_length(client_email) <= 254 AND client_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
CREATE OR REPLACE FUNCTION public.normalize_api_key_client_email() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.client_email := nullif(lower(btrim(NEW.client_email)), '');
  RETURN NEW;
END $$;
CREATE TRIGGER api_keys_normalize_client_email BEFORE INSERT OR UPDATE OF client_email ON public.api_keys FOR EACH ROW EXECUTE FUNCTION public.normalize_api_key_client_email();
CREATE INDEX IF NOT EXISTS api_keys_client_email_idx ON public.api_keys (client_email) WHERE client_email IS NOT NULL;
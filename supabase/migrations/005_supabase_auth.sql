ALTER TABLE public.users
  ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.register_customer_auth(
  p_auth_user_id UUID,
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_lang TEXT,
  p_referral_code TEXT,
  p_referred_by_code TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  referrer_id BIGINT;
  user_row public.users%ROWTYPE;
BEGIN
  IF p_referred_by_code IS NOT NULL AND trim(p_referred_by_code) <> '' THEN
    SELECT id INTO referrer_id FROM public.users
    WHERE referral_code = upper(trim(p_referred_by_code)) AND role = 'customer';
    IF referrer_id IS NULL THEN RAISE EXCEPTION 'invalid_referral'; END IF;
  END IF;

  INSERT INTO public.users(name,email,phone,password_hash,auth_user_id,lang,referral_code,referred_by)
  VALUES(trim(p_name),lower(trim(p_email)),p_phone,NULL,p_auth_user_id,p_lang,p_referral_code,referrer_id)
  RETURNING * INTO user_row;

  RETURN to_jsonb(user_row) - 'password_hash' - 'auth_user_id';
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'email_taken';
END;
$$;

CREATE OR REPLACE FUNCTION public.link_legacy_auth_user(
  p_user_id BIGINT,
  p_auth_user_id UUID
) RETURNS VOID
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.users
  SET auth_user_id = p_auth_user_id,
      password_hash = NULL
  WHERE id = p_user_id
    AND auth_user_id IS NULL
    AND password_hash IS NOT NULL;

  IF NOT FOUND AND NOT EXISTS (
    SELECT 1 FROM public.users WHERE id = p_user_id AND auth_user_id = p_auth_user_id
  ) THEN
    RAISE EXCEPTION 'legacy_auth_link_conflict';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.register_customer_auth(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.link_legacy_auth_user(BIGINT,UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_customer_auth(UUID,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.link_legacy_auth_user(BIGINT,UUID) TO service_role;

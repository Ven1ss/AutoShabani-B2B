-- Identity and consent collected when a person signs in with an email account.
-- Consent columns can be written only by complete_account_details (or the signup trigger).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS privacy_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS marketing_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS marketing_consent_at timestamptz;

CREATE TABLE IF NOT EXISTS public.account_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  accepted_terms boolean NOT NULL,
  accepted_privacy boolean NOT NULL,
  marketing boolean NOT NULL DEFAULT false,
  accepted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.account_consents ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.account_consents FROM PUBLIC, anon;
GRANT SELECT ON public.account_consents TO authenticated;

CREATE INDEX IF NOT EXISTS account_consents_user_id_idx
  ON public.account_consents (user_id, accepted_at DESC);

DROP POLICY IF EXISTS "Users can view own consents" ON public.account_consents;
CREATE POLICY "Users can view own consents"
  ON public.account_consents FOR SELECT
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Cannot update approval status';
    END IF;
    IF NEW.credit_limit IS DISTINCT FROM OLD.credit_limit THEN
      RAISE EXCEPTION 'Cannot update credit limit';
    END IF;
    IF NEW.payment_terms IS DISTINCT FROM OLD.payment_terms THEN
      RAISE EXCEPTION 'Cannot update payment terms';
    END IF;
    IF current_setting('app.allow_consent_update', true) IS DISTINCT FROM 'on' THEN
      IF NEW.terms_accepted_at IS DISTINCT FROM OLD.terms_accepted_at
        OR NEW.privacy_accepted_at IS DISTINCT FROM OLD.privacy_accepted_at
        OR NEW.terms_version IS DISTINCT FROM OLD.terms_version
        OR NEW.marketing_consent IS DISTINCT FROM OLD.marketing_consent
        OR NEW.marketing_consent_at IS DISTINCT FROM OLD.marketing_consent_at
      THEN
        RAISE EXCEPTION 'Consent can only be recorded through the account form';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_account_details(
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_accept_terms boolean,
  p_accept_privacy boolean,
  p_marketing boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_first text := btrim(regexp_replace(COALESCE(p_first_name, ''), '\s+', ' ', 'g'));
  v_last text := btrim(regexp_replace(COALESCE(p_last_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(COALESCE(p_phone, ''), '[\s\-\(\)]', '', 'g');
  v_version text := '2026-12-11';
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT COALESCE(p_accept_terms, false) OR NOT COALESCE(p_accept_privacy, false) THEN
    RAISE EXCEPTION 'You must accept the Terms of Use and the Privacy Notice';
  END IF;

  IF length(v_first) < 2 OR length(v_first) > 80 OR v_first ~ '[0-9<>]' THEN
    RAISE EXCEPTION 'Please enter your real given name';
  END IF;

  IF length(v_last) < 2 OR length(v_last) > 80 OR v_last ~ '[0-9<>]' THEN
    RAISE EXCEPTION 'Please enter your real surname';
  END IF;

  IF v_phone !~ '^\+[1-9][0-9]{7,14}$'
    OR v_phone IN ('+1234567890', '+0000000000', '+1111111111', '+9999999999') THEN
    RAISE EXCEPTION 'Please enter a valid phone number in international format';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RAISE EXCEPTION 'Account profile was not found';
  END IF;

  PERFORM set_config('app.allow_consent_update', 'on', true);

  UPDATE public.profiles
  SET
    first_name = v_first,
    last_name = v_last,
    full_name = v_first || ' ' || v_last,
    phone = v_phone,
    terms_accepted_at = now(),
    privacy_accepted_at = now(),
    terms_version = v_version,
    marketing_consent = COALESCE(p_marketing, false),
    marketing_consent_at = CASE WHEN COALESCE(p_marketing, false) THEN now() ELSE NULL END,
    updated_at = now()
  WHERE id = v_user_id;

  INSERT INTO public.account_consents (
    user_id,
    terms_version,
    accepted_terms,
    accepted_privacy,
    marketing
  ) VALUES (
    v_user_id,
    v_version,
    true,
    true,
    COALESCE(p_marketing, false)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_account_details(text, text, text, boolean, boolean, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_account_details(text, text, text, boolean, boolean, boolean) TO authenticated;

-- Keep the signup trigger in step with the new columns.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'vault', 'extensions'
AS $function$
DECLARE
  function_url text;
  service_key text;
  project_url text;
  accepted_terms boolean := COALESCE((NEW.raw_user_meta_data->>'terms_accepted')::boolean, false);
  accepted_privacy boolean := COALESCE((NEW.raw_user_meta_data->>'privacy_accepted')::boolean, false);
  marketing boolean := COALESCE((NEW.raw_user_meta_data->>'marketing_consent')::boolean, false);
  given_name text := NULLIF(btrim(NEW.raw_user_meta_data->>'first_name'), '');
  family_name text := NULLIF(btrim(NEW.raw_user_meta_data->>'last_name'), '');
  display_name text := NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), '');
BEGIN
  IF display_name IS NULL AND given_name IS NOT NULL AND family_name IS NOT NULL THEN
    display_name := given_name || ' ' || family_name;
  END IF;

  INSERT INTO public.profiles (
    id, company_name, full_name, first_name, last_name, email, phone, address, comment,
    fiscal_number, is_vat_registered, vat_number, status,
    terms_accepted_at, privacy_accepted_at, terms_version, marketing_consent, marketing_consent_at
  )
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'company_name',
    display_name,
    given_name,
    family_name,
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'address',
    NEW.raw_user_meta_data->>'comment',
    NEW.raw_user_meta_data->>'fiscal_number',
    COALESCE((NEW.raw_user_meta_data->>'is_vat_registered')::boolean, false),
    NEW.raw_user_meta_data->>'vat_number',
    'pending',
    CASE WHEN accepted_terms THEN now() ELSE NULL END,
    CASE WHEN accepted_privacy THEN now() ELSE NULL END,
    CASE WHEN accepted_terms AND accepted_privacy THEN '2026-12-11' ELSE NULL END,
    marketing,
    CASE WHEN marketing THEN now() ELSE NULL END
  );

  IF accepted_terms AND accepted_privacy THEN
    INSERT INTO public.account_consents (user_id, terms_version, accepted_terms, accepted_privacy, marketing)
    VALUES (NEW.id, '2026-12-11', true, true, marketing);
  END IF;

  BEGIN
    SELECT decrypted_secret INTO project_url
    FROM vault.decrypted_secrets
    WHERE name = 'supabase_project_url'
    LIMIT 1;

    SELECT decrypted_secret INTO service_key
    FROM vault.decrypted_secrets
    WHERE name = 'service_role_key'
    LIMIT 1;

    IF project_url IS NULL OR service_key IS NULL THEN
      RAISE WARNING 'Registration email skipped: add supabase_project_url and service_role_key in Supabase Vault.';
    ELSE
      function_url := rtrim(project_url, '/') || '/functions/v1/send-registration-notification';

      PERFORM net.http_post(
        url := function_url,
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || service_key
        ),
        body := jsonb_build_object(
          'email', NEW.email,
          'companyName', NEW.raw_user_meta_data->>'company_name',
          'fullName', display_name,
          'phone', NEW.raw_user_meta_data->>'phone',
          'address', NEW.raw_user_meta_data->>'address',
          'comment', NEW.raw_user_meta_data->>'comment',
          'fiscalNumber', NEW.raw_user_meta_data->>'fiscal_number',
          'isVatRegistered', COALESCE((NEW.raw_user_meta_data->>'is_vat_registered')::boolean, false),
          'vatNumber', NEW.raw_user_meta_data->>'vat_number'
        )
      );
    END IF;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE WARNING 'Registration email was not queued: %', SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

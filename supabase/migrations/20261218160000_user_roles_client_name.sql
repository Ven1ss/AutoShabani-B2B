-- Show the client's name on each user_roles row in the Supabase table editor.
-- The name is copied from the profile and kept up to date when the profile changes.

ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS client_name text;

CREATE OR REPLACE FUNCTION public.profile_client_name(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result text;
  has_person_name boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'full_name'
  ) INTO has_person_name;

  IF has_person_name THEN
    EXECUTE $sql$
      SELECT COALESCE(
        NULLIF(btrim(full_name), ''),
        NULLIF(btrim(concat_ws(' ', NULLIF(btrim(first_name), ''), NULLIF(btrim(last_name), ''))), ''),
        NULLIF(btrim(company_name), ''),
        NULLIF(btrim(email), '')
      )
      FROM public.profiles
      WHERE id = $1
    $sql$
    INTO result
    USING p_user_id;
    RETURN result;
  END IF;

  SELECT COALESCE(NULLIF(btrim(company_name), ''), NULLIF(btrim(email), ''))
  INTO result
  FROM public.profiles
  WHERE id = p_user_id;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.profile_client_name(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.user_roles_set_client_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.client_name := public.profile_client_name(NEW.user_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS user_roles_set_client_name ON public.user_roles;
CREATE TRIGGER user_roles_set_client_name
  BEFORE INSERT OR UPDATE OF user_id ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.user_roles_set_client_name();

CREATE OR REPLACE FUNCTION public.profiles_sync_role_client_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_name text;
BEGIN
  next_name := public.profile_client_name(NEW.id);
  UPDATE public.user_roles
  SET client_name = next_name
  WHERE user_id = NEW.id
    AND client_name IS DISTINCT FROM next_name;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_sync_role_client_name ON public.profiles;
CREATE TRIGGER profiles_sync_role_client_name
  AFTER INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.profiles_sync_role_client_name();

UPDATE public.user_roles
SET client_name = public.profile_client_name(user_id);

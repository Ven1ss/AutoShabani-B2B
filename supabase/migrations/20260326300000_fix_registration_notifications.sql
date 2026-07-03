-- Fix registration notifications (email + in-app realtime).
-- Supersedes 20260227000000_auto_approve_signups.sql (do not re-apply that migration).

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  function_url text;
  service_key text;
  project_url text;
BEGIN
  INSERT INTO public.profiles (id, company_name, full_name, email, phone, address, comment, fiscal_number, is_vat_registered, vat_number, status)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'company_name',
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'address',
    NEW.raw_user_meta_data->>'comment',
    NEW.raw_user_meta_data->>'fiscal_number',
    COALESCE((NEW.raw_user_meta_data->>'is_vat_registered')::boolean, false),
    NEW.raw_user_meta_data->>'vat_number',
    'pending'
  );

  project_url := nullif(trim(current_setting('app.settings.supabase_url', true)), '');
  service_key := nullif(trim(current_setting('app.settings.service_role_key', true)), '');

  IF project_url IS NULL OR service_key IS NULL THEN
    RAISE WARNING 'Registration email skipped: set app.settings.supabase_url and app.settings.service_role_key on the database (see ADMIN-SETUP.md). The app may still notify admins after signup.';
    RETURN NEW;
  END IF;

  function_url := project_url || '/functions/v1/send-registration-notification';

  PERFORM net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body := jsonb_build_object(
      'email', NEW.email,
      'companyName', NEW.raw_user_meta_data->>'company_name',
      'fullName', NEW.raw_user_meta_data->>'full_name',
      'phone', NEW.raw_user_meta_data->>'phone',
      'address', NEW.raw_user_meta_data->>'address',
      'comment', NEW.raw_user_meta_data->>'comment',
      'fiscalNumber', NEW.raw_user_meta_data->>'fiscal_number',
      'isVatRegistered', COALESCE((NEW.raw_user_meta_data->>'is_vat_registered')::boolean, false),
      'vatNumber', NEW.raw_user_meta_data->>'vat_number'
    )
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Failed to send admin notification via pg_net: %', SQLERRM;
    RETURN NEW;
END;
$function$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Could not add profiles to supabase_realtime: %', SQLERRM;
END;
$$;

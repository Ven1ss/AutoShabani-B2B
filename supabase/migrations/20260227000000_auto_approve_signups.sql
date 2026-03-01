-- Auto-approve new signups so users can use the app immediately without admin approval.
-- Replace handle_new_user to set status = 'approved' instead of 'pending'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  function_url text;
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
    'approved'
  );

  function_url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-registration-notification';
  PERFORM net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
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
    RAISE WARNING 'Failed to send admin notification: %', SQLERRM;
    RETURN NEW;
END;
$function$;

-- Update the handle_new_user function to also notify admin
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  function_url text;
BEGIN
  -- Insert profile
  INSERT INTO public.profiles (id, company_name, email, phone, address, comment, status)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'company_name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'address',
    NEW.raw_user_meta_data->>'comment',
    'pending'
  );
  
  -- Send notification to admin via edge function
  function_url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-registration-notification';
  
  -- Use pg_net to call the edge function asynchronously
  PERFORM net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := jsonb_build_object(
      'email', NEW.email,
      'companyName', NEW.raw_user_meta_data->>'company_name',
      'phone', NEW.raw_user_meta_data->>'phone',
      'address', NEW.raw_user_meta_data->>'address',
      'comment', NEW.raw_user_meta_data->>'comment'
    )
  );
  
  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't fail the user creation
    RAISE WARNING 'Failed to send admin notification: %', SQLERRM;
    RETURN NEW;
END;
$$;
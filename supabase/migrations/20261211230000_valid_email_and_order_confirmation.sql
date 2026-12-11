-- Valid signup emails, password-reset support data, and automatic customer order emails.
-- Also removes the audit mailbox created while checking live signup rules.

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Email validation (enforced before auth.users is written)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_valid_signup_email(raw_email text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  normalized text;
  local_part text;
  domain_part text;
  labels text[];
  label text;
  tld text;
  blocked text;
  disposable text[] := ARRAY[
    '10minutemail.com','10minutemail.net','1secmail.com','1secmail.net','1secmail.org',
    '20minutemail.com','burnermail.io','courriel.fr.nf','discard.email','discardmail.com',
    'dispostable.com','dropmail.me','email-fake.com','emailfake.com','emailondeck.com',
    'fakeinbox.com','fakemail.net','generator.email','getairmail.com','getnada.com',
    'grr.la','guerrillamail.biz','guerrillamail.com','guerrillamail.de','guerrillamail.info',
    'guerrillamail.net','guerrillamail.org','guerrillamailblock.com','inboxkitten.com',
    'jetable.org','mailcatch.com','mailinator.com','mailinator.net','mailinator.org',
    'mailinator2.com','mailnesia.com','mailnull.com','mintemail.com','minuteinbox.com',
    'moakt.com','mohmal.com','mytemp.email','notmailinator.com','sharklasers.com',
    'spam4.me','spamgourmet.com','temp-mail.io','temp-mail.org','tempail.com',
    'tempinbox.com','tempmail.com','tempmail.ninja','tempmail.plus','tempmailaddress.com',
    'tempmailo.com','throwaway.email','throwawaymail.com','tmpmail.net','tmpmail.org',
    'trash-mail.com','trashmail.com','trashmail.de','trashmail.net','trashmail.org',
    'yopmail.com','yopmail.fr','yopmail.net'
  ];
  reserved_domains text[] := ARRAY['example.com','example.net','example.org','invalid','localhost','test.com'];
  reserved_tlds text[] := ARRAY['example','invalid','local','localhost','test'];
BEGIN
  IF raw_email IS NULL THEN
    RETURN false;
  END IF;

  normalized := lower(btrim(raw_email));
  IF length(normalized) < 6 OR length(normalized) > 255 THEN
    RETURN false;
  END IF;
  IF normalized !~ '^[^[:space:]@]+@[^[:space:]@]+$' THEN
    RETURN false;
  END IF;

  local_part := split_part(normalized, '@', 1);
  domain_part := split_part(normalized, '@', 2);
  IF local_part = '' OR domain_part = '' OR length(local_part) > 64 THEN
    RETURN false;
  END IF;
  IF left(local_part, 1) = '.' OR right(local_part, 1) = '.' THEN
    RETURN false;
  END IF;
  IF position('..' in local_part) > 0 OR position('..' in domain_part) > 0 THEN
    RETURN false;
  END IF;
  IF local_part !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+$' THEN
    RETURN false;
  END IF;

  labels := string_to_array(domain_part, '.');
  IF array_length(labels, 1) IS NULL OR array_length(labels, 1) < 2 THEN
    RETURN false;
  END IF;

  tld := labels[array_length(labels, 1)];
  IF tld !~ '^[a-z]{2,24}$' OR tld = ANY (reserved_tlds) THEN
    RETURN false;
  END IF;

  FOREACH label IN ARRAY labels LOOP
    IF label !~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$' THEN
      RETURN false;
    END IF;
  END LOOP;

  IF domain_part = ANY (reserved_domains) OR domain_part = ANY (disposable) THEN
    RETURN false;
  END IF;

  FOREACH blocked IN ARRAY disposable LOOP
    IF domain_part LIKE '%.' || blocked THEN
      RETURN false;
    END IF;
  END LOOP;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.is_valid_signup_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_valid_signup_email(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_valid_signup_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_valid_signup_email(NEW.email) THEN
    RAISE EXCEPTION 'Please use a valid email address. Disposable and fake addresses are not allowed.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_valid_signup_email() FROM PUBLIC;

DROP TRIGGER IF EXISTS enforce_valid_signup_email ON auth.users;
CREATE TRIGGER enforce_valid_signup_email
  BEFORE INSERT OR UPDATE OF email ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_valid_signup_email();

-- Clearer API error when the Auth "Before User Created" hook is enabled.
CREATE OR REPLACE FUNCTION public.hook_before_user_created(event jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  email text := event->'user'->>'email';
BEGIN
  IF NOT public.is_valid_signup_email(email) THEN
    RETURN jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 400,
        'message', 'Please use a valid email address. Disposable and fake addresses are not allowed.'
      )
    );
  END IF;
  RETURN jsonb_build_object();
END;
$$;

REVOKE ALL ON FUNCTION public.hook_before_user_created(jsonb) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
    GRANT EXECUTE ON FUNCTION public.hook_before_user_created(jsonb) TO supabase_auth_admin;
  END IF;
END $$;

-- Remove the disposable mailbox created while probing signup rules.
DELETE FROM auth.users
WHERE lower(email) LIKE 'audit-probe-%@mailinator.com';

-- ---------------------------------------------------------------------------
-- Customer order confirmation
-- The previous trigger emailed before line items existed and read app.settings,
-- which hosted Supabase does not allow. Queue the mail after items are inserted.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.queue_order_confirmation_email(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault, extensions
AS $$
DECLARE
  project_url text;
  service_key text;
  function_url text;
BEGIN
  IF p_order_id IS NULL THEN
    RETURN;
  END IF;

  SELECT decrypted_secret INTO project_url
  FROM vault.decrypted_secrets
  WHERE name = 'supabase_project_url'
  LIMIT 1;

  SELECT decrypted_secret INTO service_key
  FROM vault.decrypted_secrets
  WHERE name = 'service_role_key'
  LIMIT 1;

  IF project_url IS NULL OR service_key IS NULL THEN
    RAISE WARNING 'Order confirmation email skipped: add supabase_project_url and service_role_key to Vault.';
    RETURN;
  END IF;

  function_url := rtrim(project_url, '/') || '/functions/v1/send-order-confirmation';

  PERFORM net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_key
    ),
    body := jsonb_build_object('orderId', p_order_id)
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Order confirmation email queue failed: %', SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_order_confirmation_email(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.notify_order_confirmation_from_items()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
BEGIN
  FOR v_order_id IN
    SELECT DISTINCT order_id FROM new_order_items
  LOOP
    PERFORM public.queue_order_confirmation_email(v_order_id);
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_order_confirmation_from_items() FROM PUBLIC;

DROP TRIGGER IF EXISTS order_created_email_trigger ON public.orders;
DROP TRIGGER IF EXISTS order_items_email_confirmation ON public.order_items;

CREATE TRIGGER order_items_email_confirmation
  AFTER INSERT ON public.order_items
  REFERENCING NEW TABLE AS new_order_items
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_order_confirmation_from_items();

CREATE OR REPLACE FUNCTION public.send_order_confirmation_email(order_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.queue_order_confirmation_email(order_uuid);
END;
$$;

REVOKE ALL ON FUNCTION public.send_order_confirmation_email(uuid) FROM PUBLIC;

-- Trigger functions run as their owner. Keep EXECUTE for that role after revoking PUBLIC.
DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY[current_user, 'postgres', 'supabase_admin', 'service_role']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.queue_order_confirmation_email(uuid) TO %I', role_name);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.notify_order_confirmation_from_items() TO %I', role_name);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.send_order_confirmation_email(uuid) TO %I', role_name);
    END IF;
  END LOOP;
END $$;

-- One confirmation log per order, so the edge function can send exactly once.
DELETE FROM public.email_notifications a
USING public.email_notifications b
WHERE a.order_id IS NOT NULL
  AND a.order_id = b.order_id
  AND a.notification_type = b.notification_type
  AND a.ctid > b.ctid;

CREATE UNIQUE INDEX IF NOT EXISTS email_notifications_order_type_uidx
  ON public.email_notifications (order_id, notification_type);

-- Checkout: lock stock, reject empty or invalid carts, then reserve the quantity.
CREATE OR REPLACE FUNCTION public.place_order_secure(
  p_payment_method public.payment_method DEFAULT 'cash',
  p_comment text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_total numeric(10, 2) := 0;
  v_item record;
  v_updated integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_user_id AND status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Account not approved';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.cart_items ci
    INNER JOIN public.products p ON p.id = ci.product_id
    WHERE ci.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  FOR v_item IN
    SELECT ci.product_id, ci.quantity, p.price, p.stock_quantity, p.name
    FROM public.cart_items ci
    INNER JOIN public.products p ON p.id = ci.product_id
    WHERE ci.user_id = v_user_id
    ORDER BY p.id
    FOR UPDATE OF p
  LOOP
    IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity for %', v_item.name;
    END IF;
    IF v_item.quantity > v_item.stock_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_item.name;
    END IF;
    v_total := v_total + (v_item.price * v_item.quantity);
  END LOOP;

  INSERT INTO public.orders (user_id, total_amount, status, payment_method, comment)
  VALUES (v_user_id, v_total, 'pending', p_payment_method, NULLIF(btrim(COALESCE(p_comment, '')), ''))
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, product_id, quantity, price)
  SELECT v_order_id, ci.product_id, ci.quantity, p.price
  FROM public.cart_items ci
  INNER JOIN public.products p ON p.id = ci.product_id
  WHERE ci.user_id = v_user_id;

  FOR v_item IN
    SELECT ci.product_id, ci.quantity, p.name
    FROM public.cart_items ci
    INNER JOIN public.products p ON p.id = ci.product_id
    WHERE ci.user_id = v_user_id
    ORDER BY p.id
  LOOP
    UPDATE public.products
    SET stock_quantity = stock_quantity - v_item.quantity,
        updated_at = now()
    WHERE id = v_item.product_id
      AND stock_quantity >= v_item.quantity;
    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated = 0 THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_item.name;
    END IF;
  END LOOP;

  DELETE FROM public.cart_items WHERE user_id = v_user_id;

  RETURN v_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order_secure(public.payment_method, text) TO authenticated;

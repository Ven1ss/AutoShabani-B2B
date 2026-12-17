-- Customer debt ledger for the admin dashboard.
-- Balances are derived from invoices and payment allocations. They are not stored as editable totals.
-- Only an account with the admin role can read or change these records.
-- This migration does not create a login or store a password.
-- If venisasllani01@gmail.com already has a profile, the admin role is granted.
-- If that account does not exist yet, create it through the normal signup screen, then run:
--   INSERT INTO public.user_roles (user_id, role)
--   SELECT id, 'admin'::public.app_role
--   FROM public.profiles
--   WHERE lower(email) = 'venisasllani01@gmail.com'
--   ON CONFLICT (user_id, role) DO NOTHING;

CREATE SEQUENCE IF NOT EXISTS public.debt_customer_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.debt_invoice_seq;

CREATE TABLE IF NOT EXISTS public.debt_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_code text NOT NULL UNIQUE,
  full_name text NOT NULL,
  company_name text,
  phone text NOT NULL,
  address text,
  username text,
  email text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  CONSTRAINT debt_customers_name_len CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT debt_customers_phone_len CHECK (char_length(btrim(phone)) BETWEEN 6 AND 30)
);

CREATE UNIQUE INDEX IF NOT EXISTS debt_customers_username_lower
  ON public.debt_customers (lower(username))
  WHERE username IS NOT NULL AND btrim(username) <> '';

CREATE INDEX IF NOT EXISTS debt_customers_name_lower
  ON public.debt_customers (lower(full_name));

CREATE INDEX IF NOT EXISTS debt_customers_phone
  ON public.debt_customers (phone);

CREATE TABLE IF NOT EXISTS public.debt_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.debt_customers(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL,
  purchase_date date NOT NULL,
  due_date date,
  description text NOT NULL,
  total_amount numeric(14,2) NOT NULL,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  voided_at timestamptz,
  void_reason text,
  CONSTRAINT debt_invoices_total_positive CHECK (total_amount > 0),
  CONSTRAINT debt_invoices_due_after_purchase CHECK (due_date IS NULL OR due_date >= purchase_date)
);

CREATE UNIQUE INDEX IF NOT EXISTS debt_invoices_number_lower
  ON public.debt_invoices (lower(invoice_number))
  WHERE voided_at IS NULL;

CREATE INDEX IF NOT EXISTS debt_invoices_customer
  ON public.debt_invoices (customer_id, purchase_date DESC);

CREATE INDEX IF NOT EXISTS debt_invoices_due
  ON public.debt_invoices (due_date)
  WHERE voided_at IS NULL;

CREATE TABLE IF NOT EXISTS public.debt_invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.debt_invoices(id) ON DELETE CASCADE,
  description text NOT NULL,
  sku text,
  quantity numeric(12,3) NOT NULL,
  unit_price numeric(14,2) NOT NULL,
  total_price numeric(14,2) NOT NULL,
  CONSTRAINT debt_invoice_items_qty CHECK (quantity > 0),
  CONSTRAINT debt_invoice_items_price CHECK (unit_price >= 0 AND total_price >= 0)
);

CREATE INDEX IF NOT EXISTS debt_invoice_items_invoice
  ON public.debt_invoice_items (invoice_id);

CREATE TABLE IF NOT EXISTS public.debt_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.debt_customers(id) ON DELETE RESTRICT,
  payment_date date NOT NULL,
  amount numeric(14,2) NOT NULL,
  payment_method text NOT NULL,
  reference_number text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  reversed_at timestamptz,
  reversed_by uuid,
  reversal_reason text,
  CONSTRAINT debt_payments_amount_positive CHECK (amount > 0),
  CONSTRAINT debt_payments_method CHECK (payment_method IN ('cash', 'bank_transfer', 'other'))
);

CREATE INDEX IF NOT EXISTS debt_payments_customer
  ON public.debt_payments (customer_id, payment_date DESC);

CREATE INDEX IF NOT EXISTS debt_payments_date
  ON public.debt_payments (payment_date)
  WHERE reversed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.debt_payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.debt_payments(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.debt_invoices(id) ON DELETE RESTRICT,
  allocated_amount numeric(14,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT debt_allocations_positive CHECK (allocated_amount > 0),
  CONSTRAINT debt_allocations_unique UNIQUE (payment_id, invoice_id)
);

CREATE INDEX IF NOT EXISTS debt_allocations_invoice
  ON public.debt_payment_allocations (invoice_id);

CREATE TABLE IF NOT EXISTS public.debt_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS debt_audit_created
  ON public.debt_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS debt_audit_entity
  ON public.debt_audit_logs (entity_type, entity_id);

ALTER TABLE public.debt_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS debt_customers_admin_select ON public.debt_customers;
CREATE POLICY debt_customers_admin_select ON public.debt_customers
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS debt_invoices_admin_select ON public.debt_invoices;
CREATE POLICY debt_invoices_admin_select ON public.debt_invoices
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS debt_invoice_items_admin_select ON public.debt_invoice_items;
CREATE POLICY debt_invoice_items_admin_select ON public.debt_invoice_items
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS debt_payments_admin_select ON public.debt_payments;
CREATE POLICY debt_payments_admin_select ON public.debt_payments
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS debt_allocations_admin_select ON public.debt_payment_allocations;
CREATE POLICY debt_allocations_admin_select ON public.debt_payment_allocations
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS debt_audit_admin_select ON public.debt_audit_logs;
CREATE POLICY debt_audit_admin_select ON public.debt_audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.debt_audit_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit records cannot be changed';
END;
$$;

DROP TRIGGER IF EXISTS debt_audit_no_update ON public.debt_audit_logs;
CREATE TRIGGER debt_audit_no_update
  BEFORE UPDATE OR DELETE ON public.debt_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.debt_audit_immutable();

CREATE OR REPLACE FUNCTION public.debt_require_admin()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR NOT public.has_role(uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'NOT_AUTHORIZED' USING ERRCODE = '42501';
  END IF;
  RETURN uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_business_today()
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT (now() AT TIME ZONE 'Europe/Tirane')::date;
$$;

CREATE OR REPLACE FUNCTION public.debt_digits(p_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(COALESCE(p_value, ''), '[^0-9]', '', 'g');
$$;

CREATE OR REPLACE FUNCTION public.debt_audit(
  p_admin uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.debt_audit_logs (admin_user_id, action, entity_type, entity_id, details)
  VALUES (p_admin, p_action, p_entity_type, p_entity_id, COALESCE(p_details, '{}'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_assert_payment_balanced()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  pay public.debt_payments%ROWTYPE;
  allocated numeric(14,2);
BEGIN
  SELECT * INTO pay
  FROM public.debt_payments
  WHERE id = COALESCE(NEW.payment_id, OLD.payment_id);

  IF NOT FOUND OR pay.reversed_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(allocated_amount), 0) INTO allocated
  FROM public.debt_payment_allocations
  WHERE payment_id = pay.id;

  IF allocated <> pay.amount THEN
    RAISE EXCEPTION 'VALIDATION: Payment allocations (%) must equal the payment amount (%)', allocated, pay.amount;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS debt_payment_balanced ON public.debt_payment_allocations;
CREATE CONSTRAINT TRIGGER debt_payment_balanced
  AFTER INSERT OR UPDATE OR DELETE ON public.debt_payment_allocations
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.debt_assert_payment_balanced();

CREATE OR REPLACE FUNCTION public.debt_assert_invoice_not_overpaid()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- A payment may be larger than the invoice. The extra is money in advance and the balance goes negative.
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS debt_invoice_not_overpaid ON public.debt_payment_allocations;
CREATE CONSTRAINT TRIGGER debt_invoice_not_overpaid
  AFTER INSERT OR UPDATE ON public.debt_payment_allocations
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.debt_assert_invoice_not_overpaid();

CREATE OR REPLACE FUNCTION public.debt_find_matches(
  p_full_name text,
  p_phone text,
  p_email text,
  p_company_name text,
  p_exclude uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := public.debt_require_admin();
  name_key text := lower(btrim(COALESCE(p_full_name, '')));
  phone_key text := public.debt_digits(p_phone);
  email_key text := lower(btrim(COALESCE(p_email, '')));
  company_key text := lower(btrim(COALESCE(p_company_name, '')));
BEGIN
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', c.id,
      'customer_code', c.customer_code,
      'full_name', c.full_name,
      'company_name', c.company_name,
      'phone', c.phone,
      'email', c.email
    ) ORDER BY c.full_name)
    FROM public.debt_customers c
    WHERE (p_exclude IS NULL OR c.id <> p_exclude)
      AND (
        (name_key <> '' AND lower(btrim(c.full_name)) = name_key)
        OR (
          length(phone_key) >= 8
          AND length(public.debt_digits(c.phone)) >= 8
          AND right(public.debt_digits(c.phone), 8) = right(phone_key, 8)
        )
        OR (email_key <> '' AND lower(btrim(COALESCE(c.email, ''))) = email_key)
        OR (
          company_key <> ''
          AND c.company_name IS NOT NULL
          AND lower(btrim(c.company_name)) = company_key
        )
      )
  ), '[]'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_save_customer(
  p_id uuid,
  p_full_name text,
  p_company_name text,
  p_phone text,
  p_address text,
  p_username text,
  p_email text,
  p_notes text,
  p_acknowledge boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  v_name text := btrim(COALESCE(p_full_name, ''));
  v_phone text := btrim(COALESCE(p_phone, ''));
  v_company text := NULLIF(btrim(COALESCE(p_company_name, '')), '');
  v_address text := NULLIF(btrim(COALESCE(p_address, '')), '');
  v_username text := NULLIF(btrim(COALESCE(p_username, '')), '');
  v_email text := NULLIF(lower(btrim(COALESCE(p_email, ''))), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  matches jsonb;
  row public.debt_customers%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'VALIDATION: Enter the customer name';
  END IF;
  IF char_length(v_phone) < 6 OR char_length(v_phone) > 30 THEN
    RAISE EXCEPTION 'VALIDATION: Enter a phone number';
  END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'VALIDATION: Enter a valid email address';
  END IF;

  matches := public.debt_find_matches(v_name, v_phone, v_email, v_company, p_id);
  IF jsonb_array_length(matches) > 0 AND NOT COALESCE(p_acknowledge, false) THEN
    RAISE EXCEPTION 'DUPLICATE_CUSTOMER' USING DETAIL = matches::text;
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.debt_customers (
      customer_code, full_name, company_name, phone, address, username, email, notes, created_by
    ) VALUES (
      'C-' || lpad(nextval('public.debt_customer_code_seq')::text, 6, '0'),
      v_name, v_company, v_phone, v_address, v_username, v_email, v_notes, admin_id
    )
    RETURNING * INTO row;
    PERFORM public.debt_audit(admin_id, 'customer_created', 'customer', row.id, jsonb_build_object(
      'customer_code', row.customer_code, 'full_name', row.full_name, 'phone', row.phone
    ));
  ELSE
    UPDATE public.debt_customers
    SET full_name = v_name,
        company_name = v_company,
        phone = v_phone,
        address = v_address,
        username = v_username,
        email = v_email,
        notes = v_notes,
        updated_at = now()
    WHERE id = p_id
    RETURNING * INTO row;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'NOT_FOUND';
    END IF;
    PERFORM public.debt_audit(admin_id, 'customer_updated', 'customer', row.id, jsonb_build_object(
      'full_name', row.full_name, 'phone', row.phone
    ));
  END IF;

  RETURN jsonb_build_object(
    'id', row.id,
    'customer_code', row.customer_code,
    'full_name', row.full_name,
    'company_name', row.company_name,
    'phone', row.phone,
    'address', row.address,
    'username', row.username,
    'email', row.email,
    'notes', row.notes,
    'created_at', row.created_at,
    'updated_at', row.updated_at,
    'archived_at', row.archived_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_archive_customer(p_id uuid, p_archive boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  row public.debt_customers%ROWTYPE;
BEGIN
  UPDATE public.debt_customers
  SET archived_at = CASE WHEN p_archive THEN now() ELSE NULL END,
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  PERFORM public.debt_audit(
    admin_id,
    CASE WHEN p_archive THEN 'customer_archived' ELSE 'customer_restored' END,
    'customer',
    row.id,
    jsonb_build_object('customer_code', row.customer_code, 'full_name', row.full_name)
  );
  RETURN jsonb_build_object('id', row.id, 'archived_at', row.archived_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_invoice_paid(p_invoice_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(SUM(a.allocated_amount), 0)
  FROM public.debt_payment_allocations a
  JOIN public.debt_payments p ON p.id = a.payment_id
  WHERE a.invoice_id = p_invoice_id
    AND p.reversed_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.debt_invoice_json(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
  SELECT jsonb_build_object(
    'id', i.id,
    'customer_id', i.customer_id,
    'invoice_number', i.invoice_number,
    'purchase_date', i.purchase_date,
    'due_date', i.due_date,
    'description', i.description,
    'notes', i.notes,
    'total_amount', i.total_amount,
    'amount_paid', public.debt_invoice_paid(i.id),
    'remaining', i.total_amount - public.debt_invoice_paid(i.id),
    'status', CASE
      WHEN i.voided_at IS NOT NULL THEN 'void'
      WHEN i.total_amount - public.debt_invoice_paid(i.id) <= 0 THEN 'paid'
      WHEN i.due_date IS NOT NULL AND i.due_date < public.debt_business_today() THEN 'overdue'
      WHEN public.debt_invoice_paid(i.id) > 0 THEN 'partial'
      ELSE 'unpaid'
    END,
    'voided_at', i.voided_at,
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', it.id,
        'description', it.description,
        'sku', it.sku,
        'quantity', it.quantity,
        'unit_price', it.unit_price,
        'total_price', it.total_price
      ) ORDER BY it.description)
      FROM public.debt_invoice_items it
      WHERE it.invoice_id = i.id
    ), '[]'::jsonb)
  )
  FROM public.debt_invoices i
  WHERE i.id = p_invoice_id;
$$;

CREATE OR REPLACE FUNCTION public.debt_replace_items(
  p_invoice_id uuid,
  p_items jsonb
)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  item jsonb;
  description text;
  sku text;
  quantity numeric(12,3);
  unit_price numeric(14,2);
  line_total numeric(14,2);
  grand numeric(14,2) := 0;
  seen integer := 0;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'VALIDATION: Add at least one product';
  END IF;
  IF jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'VALIDATION: An invoice can contain at most 100 lines';
  END IF;

  DELETE FROM public.debt_invoice_items WHERE invoice_id = p_invoice_id;

  FOR item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    description := btrim(COALESCE(item->>'description', ''));
    sku := NULLIF(btrim(COALESCE(item->>'sku', '')), '');
    quantity := round(COALESCE((item->>'quantity')::numeric, 0), 3);
    unit_price := round(COALESCE((item->>'unit_price')::numeric, -1), 2);
    IF char_length(description) < 1 THEN
      RAISE EXCEPTION 'VALIDATION: Each product needs a description';
    END IF;
    IF quantity <= 0 THEN
      RAISE EXCEPTION 'VALIDATION: Quantity must be greater than zero';
    END IF;
    IF unit_price < 0 THEN
      RAISE EXCEPTION 'VALIDATION: Price cannot be negative';
    END IF;
    line_total := round(quantity * unit_price, 2);
    IF line_total < 0 THEN
      RAISE EXCEPTION 'VALIDATION: Line total cannot be negative';
    END IF;
    INSERT INTO public.debt_invoice_items (invoice_id, description, sku, quantity, unit_price, total_price)
    VALUES (p_invoice_id, description, sku, quantity, unit_price, line_total);
    grand := grand + line_total;
    seen := seen + 1;
  END LOOP;

  IF seen = 0 OR grand <= 0 THEN
    RAISE EXCEPTION 'VALIDATION: Invoice total must be greater than zero';
  END IF;
  RETURN grand;
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_create_invoice(
  p_customer_id uuid,
  p_invoice_number text,
  p_purchase_date date,
  p_due_date date,
  p_description text,
  p_notes text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  v_number text := NULLIF(btrim(COALESCE(p_invoice_number, '')), '');
  v_description text := btrim(COALESCE(p_description, ''));
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  invoice_id uuid;
  grand numeric(14,2);
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.debt_customers WHERE id = p_customer_id) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_purchase_date IS NULL THEN
    RAISE EXCEPTION 'VALIDATION: Choose a purchase date';
  END IF;
  IF p_due_date IS NOT NULL AND p_due_date < p_purchase_date THEN
    RAISE EXCEPTION 'VALIDATION: The due date cannot be before the purchase date';
  END IF;
  IF char_length(v_description) < 1 THEN
    v_description := 'Purchase';
  END IF;
  IF v_number IS NULL THEN
    v_number := 'INV-' || to_char(public.debt_business_today(), 'YYYY') || '-' || lpad(nextval('public.debt_invoice_seq')::text, 5, '0');
  END IF;

  INSERT INTO public.debt_invoices (
    customer_id, invoice_number, purchase_date, due_date, description, total_amount, notes, created_by
  ) VALUES (
    p_customer_id, v_number, p_purchase_date, p_due_date, v_description, 0.01, v_notes, admin_id
  )
  RETURNING id INTO invoice_id;

  grand := public.debt_replace_items(invoice_id, p_items);
  UPDATE public.debt_invoices
  SET total_amount = grand, updated_at = now()
  WHERE id = invoice_id;

  PERFORM public.debt_audit(admin_id, 'invoice_created', 'invoice', invoice_id, jsonb_build_object(
    'customer_id', p_customer_id, 'invoice_number', v_number, 'total_amount', grand
  ));
  RETURN public.debt_invoice_json(invoice_id);
EXCEPTION
  WHEN check_violation THEN
    RAISE EXCEPTION 'VALIDATION: Check the invoice amounts and dates';
  WHEN unique_violation THEN
    RAISE EXCEPTION 'VALIDATION: That invoice number is already in use';
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_update_invoice(
  p_invoice_id uuid,
  p_invoice_number text,
  p_purchase_date date,
  p_due_date date,
  p_description text,
  p_notes text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  row public.debt_invoices%ROWTYPE;
  paid numeric(14,2);
  grand numeric(14,2);
  v_number text := NULLIF(btrim(COALESCE(p_invoice_number, '')), '');
  v_description text := btrim(COALESCE(p_description, ''));
BEGIN
  SELECT * INTO row FROM public.debt_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR row.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_purchase_date IS NULL THEN
    RAISE EXCEPTION 'VALIDATION: Choose a purchase date';
  END IF;
  IF p_due_date IS NOT NULL AND p_due_date < p_purchase_date THEN
    RAISE EXCEPTION 'VALIDATION: The due date cannot be before the purchase date';
  END IF;
  IF v_number IS NULL THEN
    v_number := row.invoice_number;
  END IF;
  IF char_length(v_description) < 1 THEN
    v_description := row.description;
  END IF;

  paid := public.debt_invoice_paid(row.id);
  IF p_items IS NOT NULL AND paid > 0 THEN
    RAISE EXCEPTION 'VALIDATION: Products on a paid or partly paid invoice cannot be changed. Reverse the payments first.';
  END IF;

  IF p_items IS NOT NULL THEN
    grand := public.debt_replace_items(row.id, p_items);
  ELSE
    grand := row.total_amount;
  END IF;

  UPDATE public.debt_invoices
  SET invoice_number = v_number,
      purchase_date = p_purchase_date,
      due_date = p_due_date,
      description = v_description,
      notes = NULLIF(btrim(COALESCE(p_notes, '')), ''),
      total_amount = grand,
      updated_at = now()
  WHERE id = row.id;

  PERFORM public.debt_audit(admin_id, 'invoice_updated', 'invoice', row.id, jsonb_build_object(
    'invoice_number', v_number, 'total_amount', grand
  ));
  RETURN public.debt_invoice_json(row.id);
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'VALIDATION: That invoice number is already in use';
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_void_invoice(p_invoice_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  row public.debt_invoices%ROWTYPE;
BEGIN
  SELECT * INTO row FROM public.debt_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR row.voided_at IS NOT NULL THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF public.debt_invoice_paid(row.id) > 0 THEN
    RAISE EXCEPTION 'VALIDATION: Reverse the payments on this invoice before voiding it';
  END IF;
  UPDATE public.debt_invoices
  SET voided_at = now(),
      void_reason = NULLIF(btrim(COALESCE(p_reason, '')), ''),
      updated_at = now()
  WHERE id = row.id;
  PERFORM public.debt_audit(admin_id, 'invoice_voided', 'invoice', row.id, jsonb_build_object(
    'invoice_number', row.invoice_number,
    'reason', NULLIF(btrim(COALESCE(p_reason, '')), '')
  ));
  RETURN public.debt_invoice_json(row.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_record_payment(
  p_customer_id uuid,
  p_payment_date date,
  p_amount numeric,
  p_method text,
  p_reference text,
  p_notes text,
  p_allocations jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  v_amount numeric(14,2) := round(COALESCE(p_amount, 0), 2);
  v_method text := lower(btrim(COALESCE(p_method, '')));
  v_reference text := NULLIF(btrim(COALESCE(p_reference, '')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  alloc jsonb;
  invoice_id uuid;
  alloc_amount numeric(14,2);
  alloc_sum numeric(14,2) := 0;
  seen_ids uuid[] := ARRAY[]::uuid[];
  payment_id uuid;
  invoice_customer uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_customer_id::text, 0));

  IF NOT EXISTS (SELECT 1 FROM public.debt_customers WHERE id = p_customer_id FOR UPDATE) THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  IF p_payment_date IS NULL THEN
    RAISE EXCEPTION 'VALIDATION: Choose a payment date';
  END IF;
  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'VALIDATION: Payment amount must be greater than zero';
  END IF;
  IF v_method NOT IN ('cash', 'bank_transfer', 'other') THEN
    RAISE EXCEPTION 'VALIDATION: Choose a payment method';
  END IF;
  IF p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' OR jsonb_array_length(p_allocations) = 0 THEN
    RAISE EXCEPTION 'VALIDATION: Allocate the payment to at least one invoice';
  END IF;

  FOR alloc IN SELECT value FROM jsonb_array_elements(p_allocations)
  LOOP
    invoice_id := (alloc->>'invoice_id')::uuid;
    alloc_amount := round(COALESCE((alloc->>'amount')::numeric, 0), 2);
    IF alloc_amount <= 0 THEN
      RAISE EXCEPTION 'VALIDATION: Each allocation must be greater than zero';
    END IF;
    IF invoice_id = ANY(seen_ids) THEN
      RAISE EXCEPTION 'VALIDATION: An invoice can only appear once in a payment';
    END IF;
    seen_ids := array_append(seen_ids, invoice_id);
    alloc_sum := alloc_sum + alloc_amount;
  END LOOP;

  IF alloc_sum <> v_amount THEN
    RAISE EXCEPTION 'VALIDATION: The allocated amounts (%) must equal the payment (%)', alloc_sum, v_amount;
  END IF;

  PERFORM 1
  FROM public.debt_invoices
  WHERE id = ANY(seen_ids)
  FOR UPDATE;

  IF (SELECT count(*) FROM public.debt_invoices WHERE id = ANY(seen_ids) AND voided_at IS NULL) <> cardinality(seen_ids) THEN
    RAISE EXCEPTION 'VALIDATION: One of the invoices was not found';
  END IF;

  FOREACH invoice_id IN ARRAY seen_ids
  LOOP
    SELECT customer_id
    INTO invoice_customer
    FROM public.debt_invoices
    WHERE id = invoice_id;

    IF invoice_customer <> p_customer_id THEN
      RAISE EXCEPTION 'VALIDATION: Every invoice must belong to the selected customer';
    END IF;
  END LOOP;

  INSERT INTO public.debt_payments (
    customer_id, payment_date, amount, payment_method, reference_number, notes, created_by
  ) VALUES (
    p_customer_id, p_payment_date, v_amount, v_method, v_reference, v_notes, admin_id
  )
  RETURNING id INTO payment_id;

  INSERT INTO public.debt_payment_allocations (payment_id, invoice_id, allocated_amount)
  SELECT payment_id, (item->>'invoice_id')::uuid, round((item->>'amount')::numeric, 2)
  FROM jsonb_array_elements(p_allocations) item;

  PERFORM public.debt_audit(admin_id, 'payment_recorded', 'payment', payment_id, jsonb_build_object(
    'customer_id', p_customer_id,
    'amount', v_amount,
    'payment_method', v_method,
    'allocations', p_allocations
  ));

  RETURN jsonb_build_object(
    'id', payment_id,
    'customer_id', p_customer_id,
    'payment_date', p_payment_date,
    'amount', v_amount,
    'payment_method', v_method,
    'reference_number', v_reference,
    'notes', v_notes,
    'reversed_at', NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_reverse_payment(p_payment_id uuid, p_reason text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  row public.debt_payments%ROWTYPE;
  reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
BEGIN
  IF reason IS NULL THEN
    RAISE EXCEPTION 'VALIDATION: Enter a reason for the reversal';
  END IF;

  SELECT * INTO row FROM public.debt_payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(row.customer_id::text, 0));
  IF row.reversed_at IS NOT NULL THEN
    RAISE EXCEPTION 'VALIDATION: This payment has already been reversed';
  END IF;

  UPDATE public.debt_payments
  SET reversed_at = now(),
      reversed_by = admin_id,
      reversal_reason = reason
  WHERE id = row.id;

  PERFORM public.debt_audit(admin_id, 'payment_reversed', 'payment', row.id, jsonb_build_object(
    'customer_id', row.customer_id,
    'amount', row.amount,
    'reason', reason
  ));

  RETURN jsonb_build_object(
    'id', row.id,
    'amount', row.amount,
    'reversed_at', now(),
    'reversal_reason', reason
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_customer_detail(p_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  customer public.debt_customers%ROWTYPE;
  invoices jsonb;
  payments jsonb;
  total_purchases numeric(14,2);
  total_paid numeric(14,2);
  outstanding numeric(14,2);
  unpaid_count integer;
  overdue_count integer;
BEGIN
  SELECT * INTO customer FROM public.debt_customers WHERE id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND';
  END IF;

  SELECT
    COALESCE(SUM(i.total_amount), 0),
    COALESCE(SUM(public.debt_invoice_paid(i.id)), 0),
    COALESCE(SUM(i.total_amount - public.debt_invoice_paid(i.id)), 0),
    COUNT(*) FILTER (WHERE i.total_amount - public.debt_invoice_paid(i.id) > 0),
    COUNT(*) FILTER (
      WHERE i.total_amount - public.debt_invoice_paid(i.id) > 0
        AND i.due_date IS NOT NULL
        AND i.due_date < public.debt_business_today()
    )
  INTO total_purchases, total_paid, outstanding, unpaid_count, overdue_count
  FROM public.debt_invoices i
  WHERE i.customer_id = customer.id
    AND i.voided_at IS NULL;

  SELECT COALESCE(jsonb_agg(public.debt_invoice_json(i.id) ORDER BY i.purchase_date DESC, i.invoice_number DESC), '[]'::jsonb)
  INTO invoices
  FROM public.debt_invoices i
  WHERE i.customer_id = customer.id
    AND i.voided_at IS NULL;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id,
    'payment_date', p.payment_date,
    'amount', p.amount,
    'payment_method', p.payment_method,
    'reference_number', p.reference_number,
    'notes', p.notes,
    'created_at', p.created_at,
    'reversed_at', p.reversed_at,
    'reversal_reason', p.reversal_reason,
    'allocations', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'invoice_id', a.invoice_id,
        'invoice_number', inv.invoice_number,
        'allocated_amount', a.allocated_amount
      ))
      FROM public.debt_payment_allocations a
      JOIN public.debt_invoices inv ON inv.id = a.invoice_id
      WHERE a.payment_id = p.id
    ), '[]'::jsonb)
  ) ORDER BY p.payment_date DESC, p.created_at DESC), '[]'::jsonb)
  INTO payments
  FROM public.debt_payments p
  WHERE p.customer_id = customer.id;

  RETURN jsonb_build_object(
    'customer', jsonb_build_object(
      'id', customer.id,
      'customer_code', customer.customer_code,
      'full_name', customer.full_name,
      'company_name', customer.company_name,
      'phone', customer.phone,
      'address', customer.address,
      'username', customer.username,
      'email', customer.email,
      'notes', customer.notes,
      'created_at', customer.created_at,
      'updated_at', customer.updated_at,
      'archived_at', customer.archived_at
    ),
    'summary', jsonb_build_object(
      'total_purchases', total_purchases,
      'total_paid', total_paid,
      'outstanding', outstanding,
      'unpaid_count', unpaid_count,
      'overdue_count', overdue_count
    ),
    'invoices', invoices,
    'payments', payments
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_search_customers(
  p_query text DEFAULT '',
  p_filter text DEFAULT 'active',
  p_sort text DEFAULT 'debt',
  p_limit integer DEFAULT 25,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  q text := replace(replace(replace(btrim(COALESCE(p_query, '')), '%', ''), '_', ''), ',', '');
  lim integer := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100);
  off integer := GREATEST(COALESCE(p_offset, 0), 0);
  result jsonb;
BEGIN
  WITH balances AS (
    SELECT
      i.customer_id,
      i.total_amount,
      i.due_date,
      public.debt_invoice_paid(i.id) AS amount_paid,
      i.total_amount - public.debt_invoice_paid(i.id) AS remaining,
      CASE
        WHEN i.total_amount - public.debt_invoice_paid(i.id) <= 0 THEN 'paid'
        WHEN i.due_date IS NOT NULL AND i.due_date < public.debt_business_today() THEN 'overdue'
        WHEN public.debt_invoice_paid(i.id) > 0 THEN 'partial'
        ELSE 'unpaid'
      END AS status
    FROM public.debt_invoices i
    WHERE i.voided_at IS NULL
  ),
  summary AS (
    SELECT
      c.id,
      c.customer_code,
      c.full_name,
      c.company_name,
      c.phone,
      c.username,
      c.email,
      c.archived_at,
      c.created_at,
      COALESCE(SUM(b.total_amount), 0) AS total_purchases,
      COALESCE(SUM(b.amount_paid), 0) AS total_paid,
      COALESCE(SUM(b.remaining), 0) AS outstanding,
      COUNT(b.customer_id) FILTER (WHERE b.remaining > 0) AS open_invoices,
      COUNT(b.customer_id) FILTER (WHERE b.status = 'overdue') AS overdue_invoices,
      MIN(b.due_date) FILTER (WHERE b.status = 'overdue') AS oldest_overdue
    FROM public.debt_customers c
    LEFT JOIN balances b ON b.customer_id = c.id
    GROUP BY c.id
  ),
  filtered AS (
    SELECT *
    FROM summary s
    WHERE (
      q = ''
      OR s.full_name ILIKE '%' || q || '%'
      OR COALESCE(s.company_name, '') ILIKE '%' || q || '%'
      OR s.phone ILIKE '%' || q || '%'
      OR COALESCE(s.username, '') ILIKE '%' || q || '%'
      OR s.customer_code ILIKE '%' || q || '%'
    )
    AND (
      (p_filter = 'archived' AND s.archived_at IS NOT NULL)
      OR (p_filter = 'all')
      OR (p_filter = 'active' AND s.archived_at IS NULL)
      OR (p_filter = 'debt' AND s.archived_at IS NULL AND s.outstanding > 0)
      OR (p_filter = 'overdue' AND s.archived_at IS NULL AND s.overdue_invoices > 0)
      OR (p_filter = 'settled' AND s.archived_at IS NULL AND s.outstanding <= 0 AND s.total_purchases > 0)
    )
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM filtered),
    'rows', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', page.id,
        'customer_code', page.customer_code,
        'full_name', page.full_name,
        'company_name', page.company_name,
        'phone', page.phone,
        'username', page.username,
        'email', page.email,
        'total_purchases', page.total_purchases,
        'total_paid', page.total_paid,
        'outstanding', page.outstanding,
        'open_invoices', page.open_invoices,
        'overdue_invoices', page.overdue_invoices,
        'oldest_overdue', page.oldest_overdue,
        'archived_at', page.archived_at,
        'created_at', page.created_at
      ) ORDER BY page.ord)
      FROM (
        SELECT *
        FROM (
          SELECT
            id, customer_code, full_name, company_name, phone, username, email,
            total_purchases, total_paid, outstanding, open_invoices, overdue_invoices,
            oldest_overdue, archived_at, created_at,
            row_number() OVER (
              ORDER BY
                CASE WHEN p_sort = 'name' THEN full_name END ASC,
                CASE WHEN p_sort = 'oldest' THEN oldest_overdue END ASC NULLS LAST,
                CASE WHEN p_sort = 'debt' THEN outstanding END DESC,
                outstanding DESC,
                full_name ASC
            ) AS ord
          FROM filtered
        ) ranked
        WHERE ord > off AND ord <= off + lim
      ) page
    ), '[]'::jsonb)
  ) INTO result;

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_dashboard(p_from date, p_to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  v_from date := COALESCE(p_from, public.debt_business_today());
  v_to date := COALESCE(p_to, public.debt_business_today());
BEGIN
  IF v_from > v_to THEN
    RAISE EXCEPTION 'VALIDATION: The start date must be on or before the end date';
  END IF;

  RETURN jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'outstanding', COALESCE((
      SELECT SUM(i.total_amount - public.debt_invoice_paid(i.id))
      FROM public.debt_invoices i
      WHERE i.voided_at IS NULL
    ), 0),
    'customers_with_debt', (
      SELECT COUNT(*) FROM (
        SELECT i.customer_id
        FROM public.debt_invoices i
        WHERE i.voided_at IS NULL
        GROUP BY i.customer_id
        HAVING SUM(i.total_amount - public.debt_invoice_paid(i.id)) > 0
      ) s
    ),
    'open_invoices', (
      SELECT COUNT(*)
      FROM public.debt_invoices i
      WHERE i.voided_at IS NULL
        AND i.total_amount - public.debt_invoice_paid(i.id) > 0
    ),
    'payments_received', COALESCE((
      SELECT SUM(amount)
      FROM public.debt_payments
      WHERE reversed_at IS NULL
        AND payment_date BETWEEN v_from AND v_to
    ), 0),
    'overdue', COALESCE((
      SELECT SUM(i.total_amount - public.debt_invoice_paid(i.id))
      FROM public.debt_invoices i
      WHERE i.voided_at IS NULL
        AND i.due_date IS NOT NULL
        AND i.due_date < public.debt_business_today()
        AND i.total_amount - public.debt_invoice_paid(i.id) > 0
    ), 0),
    'purchases_in_range', COALESCE((
      SELECT SUM(total_amount)
      FROM public.debt_invoices
      WHERE voided_at IS NULL
        AND purchase_date BETWEEN v_from AND v_to
    ), 0),
    'recent_audit', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'action', a.action,
        'entity_type', a.entity_type,
        'entity_id', a.entity_id,
        'details', a.details,
        'created_at', a.created_at
      ) ORDER BY a.created_at DESC)
      FROM (
        SELECT * FROM public.debt_audit_logs ORDER BY created_at DESC LIMIT 8
      ) a
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_aging(p_bucket text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  today date := public.debt_business_today();
BEGIN
  RETURN jsonb_build_object(
    'as_of', today,
    'buckets', (
      WITH open_invoices AS (
        SELECT
          i.customer_id,
          i.id,
          i.total_amount - public.debt_invoice_paid(i.id) AS remaining,
          CASE
            WHEN i.due_date IS NULL OR i.due_date >= today THEN 'current'
            WHEN today - i.due_date BETWEEN 1 AND 30 THEN 'd1_30'
            WHEN today - i.due_date BETWEEN 31 AND 60 THEN 'd31_60'
            WHEN today - i.due_date BETWEEN 61 AND 90 THEN 'd61_90'
            ELSE 'd90_plus'
          END AS bucket
        FROM public.debt_invoices i
        WHERE i.voided_at IS NULL
          AND i.total_amount - public.debt_invoice_paid(i.id) > 0
      ),
      grouped AS (
        SELECT
          keys.key,
          keys.ord,
          COALESCE(SUM(o.remaining), 0) AS amount,
          COUNT(o.id) AS invoices,
          COUNT(DISTINCT o.customer_id) AS customers
        FROM (VALUES
          ('current', 1),
          ('d1_30', 2),
          ('d31_60', 3),
          ('d61_90', 4),
          ('d90_plus', 5)
        ) AS keys(key, ord)
        LEFT JOIN open_invoices o ON o.bucket = keys.key
        GROUP BY keys.key, keys.ord
      )
      SELECT jsonb_agg(jsonb_build_object(
        'key', g.key,
        'amount', g.amount,
        'invoices', g.invoices,
        'customers', g.customers
      ) ORDER BY g.ord)
      FROM grouped g
    ),
    'customers', COALESCE((
      WITH open_invoices AS (
        SELECT
          i.customer_id,
          i.due_date,
          i.total_amount - public.debt_invoice_paid(i.id) AS remaining,
          CASE
            WHEN i.due_date IS NULL OR i.due_date >= today THEN 'current'
            WHEN today - i.due_date BETWEEN 1 AND 30 THEN 'd1_30'
            WHEN today - i.due_date BETWEEN 31 AND 60 THEN 'd31_60'
            WHEN today - i.due_date BETWEEN 61 AND 90 THEN 'd61_90'
            ELSE 'd90_plus'
          END AS bucket
        FROM public.debt_invoices i
        WHERE i.voided_at IS NULL
          AND i.total_amount - public.debt_invoice_paid(i.id) > 0
      ),
      rolled AS (
        SELECT
          c.id,
          c.customer_code,
          c.full_name,
          c.company_name,
          c.phone,
          SUM(o.remaining) AS outstanding,
          MIN(o.due_date) FILTER (WHERE o.due_date IS NOT NULL AND o.due_date < today) AS oldest_overdue,
          CASE
            WHEN bool_or(o.bucket = 'd90_plus') THEN 'd90_plus'
            WHEN bool_or(o.bucket = 'd61_90') THEN 'd61_90'
            WHEN bool_or(o.bucket = 'd31_60') THEN 'd31_60'
            WHEN bool_or(o.bucket = 'd1_30') THEN 'd1_30'
            ELSE 'current'
          END AS bucket
        FROM open_invoices o
        JOIN public.debt_customers c ON c.id = o.customer_id
        GROUP BY c.id
      )
      SELECT jsonb_agg(jsonb_build_object(
        'id', r.id,
        'customer_code', r.customer_code,
        'full_name', r.full_name,
        'company_name', r.company_name,
        'phone', r.phone,
        'outstanding', r.outstanding,
        'oldest_overdue', r.oldest_overdue,
        'bucket', r.bucket
      ) ORDER BY r.outstanding DESC, r.full_name)
      FROM rolled r
      WHERE p_bucket IS NULL OR btrim(p_bucket) = '' OR r.bucket = p_bucket
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_report(p_from date, p_to date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  v_from date := COALESCE(p_from, date_trunc('year', public.debt_business_today())::date);
  v_to date := COALESCE(p_to, public.debt_business_today());
BEGIN
  IF v_from > v_to THEN
    RAISE EXCEPTION 'VALIDATION: The start date must be on or before the end date';
  END IF;

  RETURN jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'total_outstanding', COALESCE((
      SELECT SUM(i.total_amount - public.debt_invoice_paid(i.id))
      FROM public.debt_invoices i WHERE i.voided_at IS NULL
    ), 0),
    'payments_received', COALESCE((
      SELECT SUM(amount) FROM public.debt_payments
      WHERE reversed_at IS NULL AND payment_date BETWEEN v_from AND v_to
    ), 0),
    'purchases_on_credit', COALESCE((
      SELECT SUM(total_amount) FROM public.debt_invoices
      WHERE voided_at IS NULL AND purchase_date BETWEEN v_from AND v_to
    ), 0),
    'open_invoices', (
      SELECT COUNT(*) FROM public.debt_invoices i
      WHERE i.voided_at IS NULL AND i.total_amount - public.debt_invoice_paid(i.id) > 0
    ),
    'overdue', COALESCE((
      SELECT SUM(i.total_amount - public.debt_invoice_paid(i.id))
      FROM public.debt_invoices i
      WHERE i.voided_at IS NULL
        AND i.due_date IS NOT NULL
        AND i.due_date < public.debt_business_today()
        AND i.total_amount - public.debt_invoice_paid(i.id) > 0
    ), 0),
    'highest_debts', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT c.id, c.customer_code, c.full_name, c.phone,
          SUM(i.total_amount - public.debt_invoice_paid(i.id)) AS outstanding
        FROM public.debt_customers c
        JOIN public.debt_invoices i ON i.customer_id = c.id AND i.voided_at IS NULL
        GROUP BY c.id
        HAVING SUM(i.total_amount - public.debt_invoice_paid(i.id)) > 0
        ORDER BY outstanding DESC
        LIMIT 20
      ) t
    ), '[]'::jsonb),
    'settled_customers', COALESCE((
      SELECT jsonb_agg(row_to_json(t)) FROM (
        SELECT c.id, c.customer_code, c.full_name, c.phone,
          SUM(i.total_amount) AS total_purchases,
          SUM(public.debt_invoice_paid(i.id)) AS total_paid
        FROM public.debt_customers c
        JOIN public.debt_invoices i ON i.customer_id = c.id AND i.voided_at IS NULL
        GROUP BY c.id
        HAVING SUM(i.total_amount - public.debt_invoice_paid(i.id)) <= 0
           AND SUM(i.total_amount) > 0
        ORDER BY c.full_name
        LIMIT 50
      ) t
    ), '[]'::jsonb),
    'payments', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'payment_date', p.payment_date,
        'amount', p.amount,
        'payment_method', p.payment_method,
        'reference_number', p.reference_number,
        'customer_id', c.id,
        'customer_code', c.customer_code,
        'full_name', c.full_name
      ) ORDER BY p.payment_date DESC, p.created_at DESC)
      FROM public.debt_payments p
      JOIN public.debt_customers c ON c.id = p.customer_id
      WHERE p.reversed_at IS NULL
        AND p.payment_date BETWEEN v_from AND v_to
    ), '[]'::jsonb),
    'monthly', COALESCE((
      WITH months AS (
        SELECT generate_series(
          date_trunc('month', v_from)::date,
          date_trunc('month', v_to)::date,
          interval '1 month'
        )::date AS month_start
      )
      SELECT jsonb_agg(jsonb_build_object(
        'month', to_char(m.month_start, 'YYYY-MM'),
        'purchases', COALESCE((
          SELECT SUM(total_amount) FROM public.debt_invoices
          WHERE voided_at IS NULL
            AND purchase_date >= m.month_start
            AND purchase_date < (m.month_start + interval '1 month')::date
        ), 0),
        'payments', COALESCE((
          SELECT SUM(amount) FROM public.debt_payments
          WHERE reversed_at IS NULL
            AND payment_date >= m.month_start
            AND payment_date < (m.month_start + interval '1 month')::date
        ), 0),
        'outstanding_after', COALESCE((
          SELECT SUM(i.total_amount) FROM public.debt_invoices i
          WHERE i.voided_at IS NULL AND i.purchase_date < (m.month_start + interval '1 month')::date
        ), 0) - COALESCE((
          SELECT SUM(p.amount) FROM public.debt_payments p
          WHERE p.reversed_at IS NULL AND p.payment_date < (m.month_start + interval '1 month')::date
        ), 0)
      ) ORDER BY m.month_start)
      FROM months m
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_audit_log(
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  lim integer := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
  off integer := GREATEST(COALESCE(p_offset, 0), 0);
BEGIN
  RETURN jsonb_build_object(
    'total', (SELECT COUNT(*) FROM public.debt_audit_logs),
    'rows', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'admin_user_id', a.admin_user_id,
        'action', a.action,
        'entity_type', a.entity_type,
        'entity_id', a.entity_id,
        'details', a.details,
        'created_at', a.created_at
      ) ORDER BY a.created_at DESC)
      FROM (
        SELECT * FROM public.debt_audit_logs
        ORDER BY created_at DESC
        LIMIT lim OFFSET off
      ) a
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.debt_import_ledger(p_ledger jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_id uuid := public.debt_require_admin();
  customer jsonb;
  invoice jsonb;
  item jsonb;
  payment jsonb;
  allocation jsonb;
  entry jsonb;
  imported integer := 0;
  customer_seq bigint;
  invoice_seq bigint;
BEGIN
  IF p_ledger IS NULL OR jsonb_typeof(p_ledger) <> 'object' THEN
    RAISE EXCEPTION 'VALIDATION: The saved debt book could not be read';
  END IF;

  IF (SELECT count(*) FROM public.debt_customers) > 0 THEN
    RETURN jsonb_build_object('imported', false, 'customers', 0);
  END IF;

  FOR customer IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'customers', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_customers (
      id, customer_code, full_name, company_name, phone, address, username, email, notes,
      created_by, created_at, updated_at, archived_at
    ) VALUES (
      (customer->>'id')::uuid,
      customer->>'customer_code',
      customer->>'full_name',
      NULLIF(customer->>'company_name', ''),
      customer->>'phone',
      NULLIF(customer->>'address', ''),
      NULLIF(customer->>'username', ''),
      NULLIF(customer->>'email', ''),
      NULLIF(customer->>'notes', ''),
      NULLIF(customer->>'created_by', '')::uuid,
      COALESCE(NULLIF(customer->>'created_at', '')::timestamptz, now()),
      COALESCE(NULLIF(customer->>'updated_at', '')::timestamptz, now()),
      NULLIF(customer->>'archived_at', '')::timestamptz
    );
    imported := imported + 1;
  END LOOP;

  FOR invoice IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'invoices', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_invoices (
      id, customer_id, invoice_number, purchase_date, due_date, description, total_amount, notes,
      created_by, created_at, updated_at, voided_at, void_reason
    ) VALUES (
      (invoice->>'id')::uuid,
      (invoice->>'customer_id')::uuid,
      invoice->>'invoice_number',
      (invoice->>'purchase_date')::date,
      NULLIF(invoice->>'due_date', '')::date,
      COALESCE(invoice->>'description', ''),
      (invoice->>'total_amount')::numeric,
      NULLIF(invoice->>'notes', ''),
      NULLIF(invoice->>'created_by', '')::uuid,
      COALESCE(NULLIF(invoice->>'created_at', '')::timestamptz, now()),
      COALESCE(NULLIF(invoice->>'updated_at', '')::timestamptz, now()),
      NULLIF(invoice->>'voided_at', '')::timestamptz,
      NULLIF(invoice->>'void_reason', '')
    );
  END LOOP;

  FOR item IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'items', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_invoice_items (
      id, invoice_id, description, sku, quantity, unit_price, total_price
    ) VALUES (
      COALESCE(NULLIF(item->>'id', '')::uuid, gen_random_uuid()),
      (item->>'invoice_id')::uuid,
      COALESCE(item->>'description', ''),
      NULLIF(item->>'sku', ''),
      (item->>'quantity')::numeric,
      (item->>'unit_price')::numeric,
      (item->>'total_price')::numeric
    );
  END LOOP;

  FOR payment IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'payments', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_payments (
      id, customer_id, payment_date, amount, payment_method, reference_number, notes,
      created_by, created_at, reversed_at, reversed_by, reversal_reason
    ) VALUES (
      (payment->>'id')::uuid,
      (payment->>'customer_id')::uuid,
      (payment->>'payment_date')::date,
      (payment->>'amount')::numeric,
      CASE
        WHEN payment->>'payment_method' IN ('cash', 'bank_transfer', 'other') THEN payment->>'payment_method'
        ELSE 'other'
      END,
      NULLIF(payment->>'reference_number', ''),
      NULLIF(payment->>'notes', ''),
      NULLIF(payment->>'created_by', '')::uuid,
      COALESCE(NULLIF(payment->>'created_at', '')::timestamptz, now()),
      NULLIF(payment->>'reversed_at', '')::timestamptz,
      NULLIF(payment->>'reversed_by', '')::uuid,
      NULLIF(payment->>'reversal_reason', '')
    );
  END LOOP;

  FOR allocation IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'allocations', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_payment_allocations (
      id, payment_id, invoice_id, allocated_amount, created_at
    ) VALUES (
      COALESCE(NULLIF(allocation->>'id', '')::uuid, gen_random_uuid()),
      (allocation->>'payment_id')::uuid,
      (allocation->>'invoice_id')::uuid,
      (allocation->>'allocated_amount')::numeric,
      COALESCE(NULLIF(allocation->>'created_at', '')::timestamptz, now())
    );
  END LOOP;

  FOR entry IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger->'audit', '[]'::jsonb))
  LOOP
    INSERT INTO public.debt_audit_logs (admin_user_id, action, entity_type, entity_id, details, created_at)
    VALUES (
      COALESCE(NULLIF(entry->>'admin_user_id', '')::uuid, admin_id),
      COALESCE(NULLIF(entry->>'action', ''), 'imported'),
      COALESCE(NULLIF(entry->>'entity_type', ''), 'ledger'),
      NULLIF(entry->>'entity_id', '')::uuid,
      COALESCE(entry->'details', '{}'::jsonb),
      COALESCE(NULLIF(entry->>'created_at', '')::timestamptz, now())
    );
  END LOOP;

  SELECT GREATEST(
    COALESCE((p_ledger->>'customerSeq')::bigint, 1),
    COALESCE((SELECT MAX((regexp_match(customer_code, '^C-([0-9]+)$'))[1]::bigint) FROM public.debt_customers), 1)
  ) INTO customer_seq;
  PERFORM setval('public.debt_customer_code_seq', GREATEST(customer_seq, 1));

  SELECT GREATEST(
    COALESCE((p_ledger->>'invoiceSeq')::bigint, 1),
    COALESCE((SELECT MAX((regexp_match(invoice_number, '^INV-[0-9]{4}-([0-9]+)$'))[1]::bigint) FROM public.debt_invoices), 1)
  ) INTO invoice_seq;
  PERFORM setval('public.debt_invoice_seq', GREATEST(invoice_seq, 1));

  PERFORM public.debt_audit(admin_id, 'ledger_imported', 'ledger', NULL, jsonb_build_object('customers', imported));
  RETURN jsonb_build_object('imported', true, 'customers', imported);
END;
$$;

REVOKE ALL ON TABLE public.debt_customers FROM PUBLIC;
REVOKE ALL ON TABLE public.debt_invoices FROM PUBLIC;
REVOKE ALL ON TABLE public.debt_invoice_items FROM PUBLIC;
REVOKE ALL ON TABLE public.debt_payments FROM PUBLIC;
REVOKE ALL ON TABLE public.debt_payment_allocations FROM PUBLIC;
REVOKE ALL ON TABLE public.debt_audit_logs FROM PUBLIC;
REVOKE ALL ON SEQUENCE public.debt_customer_code_seq FROM PUBLIC;
REVOKE ALL ON SEQUENCE public.debt_invoice_seq FROM PUBLIC;

DO $grants$
DECLARE
  fn regprocedure;
  public_api text[] := ARRAY[
    'debt_find_matches(text,text,text,text,uuid)',
    'debt_import_ledger(jsonb)',
    'debt_save_customer(uuid,text,text,text,text,text,text,text,boolean)',
    'debt_archive_customer(uuid,boolean)',
    'debt_create_invoice(uuid,text,date,date,text,text,jsonb)',
    'debt_update_invoice(uuid,text,date,date,text,text,jsonb)',
    'debt_void_invoice(uuid,text)',
    'debt_record_payment(uuid,date,numeric,text,text,text,jsonb)',
    'debt_reverse_payment(uuid,text)',
    'debt_customer_detail(uuid)',
    'debt_search_customers(text,text,text,integer,integer)',
    'debt_dashboard(date,date)',
    'debt_aging(text)',
    'debt_report(date,date)',
    'debt_audit_log(integer,integer)'
  ];
  signature text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'debt\_%' ESCAPE '\'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn);
    END IF;
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOREACH signature IN ARRAY public_api
    LOOP
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', signature);
    END LOOP;
    GRANT SELECT ON TABLE
      public.debt_customers,
      public.debt_invoices,
      public.debt_invoice_items,
      public.debt_payments,
      public.debt_payment_allocations,
      public.debt_audit_logs
    TO authenticated;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      public.debt_customers,
      public.debt_invoices,
      public.debt_invoice_items,
      public.debt_payments,
      public.debt_payment_allocations,
      public.debt_audit_logs
    TO service_role;
  END IF;
END
$grants$;

DO $bootstrap$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    SELECT p.id, 'admin'::public.app_role
    FROM public.profiles p
    WHERE lower(p.email) = 'venisasllani01@gmail.com'
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END
$bootstrap$;

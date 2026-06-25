-- Security hardening: profile fields, search RPCs, secure checkout, views, rate limiting, order RLS

-- =============================================================================
-- ASB-001: Protect sensitive profile fields from self-service updates
-- =============================================================================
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
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_fields_trigger ON public.profiles;
CREATE TRIGGER protect_profile_fields_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_fields();

-- =============================================================================
-- ASB-002 / ASB-003: Restore secure search; remove legacy search_products
-- =============================================================================
CREATE OR REPLACE FUNCTION public.search_products_secure(search_term text)
RETURNS TABLE(
  id uuid,
  name text,
  code text,
  oem_number text,
  brand text,
  cross_reference_1 text,
  cross_reference_2 text,
  category text,
  price numeric,
  purchase_price numeric,
  stock_quantity integer,
  image_url text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_term text;
  is_admin boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

  is_admin := public.has_role(auth.uid(), 'admin'::app_role);
  normalized_term := public.normalize_search_text(search_term);

  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.code,
    p.oem_number,
    p.brand,
    p.cross_reference_1,
    p.cross_reference_2,
    p.category,
    p.price,
    CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END AS purchase_price,
    p.stock_quantity,
    p.image_url,
    p.created_at,
    p.updated_at
  FROM public.products p
  WHERE
    public.normalize_search_text(p.name) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(p.code) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(COALESCE(p.oem_number, '')) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(p.brand) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(COALESCE(p.cross_reference_1, '')) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(COALESCE(p.cross_reference_2, '')) ILIKE '%' || normalized_term || '%'
    OR public.normalize_search_text(COALESCE(p.hidden_references, '')) ILIKE '%' || normalized_term || '%'
  ORDER BY p.price;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.search_products(text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.search_products(text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.search_products(text) FROM PUBLIC;
DROP FUNCTION IF EXISTS public.search_products(text);

-- =============================================================================
-- ASB-004: Server-side checkout with validated pricing
-- =============================================================================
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

  IF NOT EXISTS (SELECT 1 FROM public.cart_items WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  FOR v_item IN
    SELECT ci.product_id, ci.quantity, p.price, p.stock_quantity, p.name
    FROM public.cart_items ci
    INNER JOIN public.products p ON p.id = ci.product_id
    WHERE ci.user_id = v_user_id
  LOOP
    IF v_item.quantity > v_item.stock_quantity THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_item.name;
    END IF;
    v_total := v_total + (v_item.price * v_item.quantity);
  END LOOP;

  INSERT INTO public.orders (user_id, total_amount, status, payment_method, comment)
  VALUES (v_user_id, v_total, 'pending', p_payment_method, p_comment)
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, product_id, quantity, price)
  SELECT v_order_id, ci.product_id, ci.quantity, p.price
  FROM public.cart_items ci
  INNER JOIN public.products p ON p.id = ci.product_id
  WHERE ci.user_id = v_user_id;

  DELETE FROM public.cart_items WHERE user_id = v_user_id;

  RETURN v_order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.place_order_secure(public.payment_method, text) TO authenticated;

-- Remove direct order creation by users (checkout must use place_order_secure)
DROP POLICY IF EXISTS "Users can create own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can create order items" ON public.order_items;

-- Require approved status for cart mutations
DROP POLICY IF EXISTS "Users can manage own cart" ON public.cart_items;
CREATE POLICY "Approved users can manage own cart"
  ON public.cart_items FOR ALL
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND status = 'approved'
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND status = 'approved'
    )
  );

-- =============================================================================
-- ASB-005: Views with security_invoker (RLS applies to caller)
-- =============================================================================
DROP VIEW IF EXISTS public.customer_order_summary;
CREATE VIEW public.customer_order_summary
WITH (security_invoker = true) AS
SELECT
  p.id AS customer_id,
  p.company_name,
  p.email,
  p.phone,
  COUNT(DISTINCT o.id) AS total_orders,
  COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.total_amount ELSE 0 END), 0) AS total_revenue,
  COALESCE(SUM(CASE WHEN o.status = 'pending' THEN o.total_amount ELSE 0 END), 0) AS pending_amount,
  MAX(o.created_at) AS last_order_date,
  p.credit_limit,
  p.payment_terms
FROM public.profiles p
LEFT JOIN public.orders o ON o.user_id = p.id
WHERE p.status = 'approved'
GROUP BY p.id, p.company_name, p.email, p.phone, p.credit_limit, p.payment_terms;

GRANT SELECT ON public.customer_order_summary TO authenticated;

DROP VIEW IF EXISTS public.low_stock_products;
CREATE VIEW public.low_stock_products
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.name,
  p.code,
  p.brand,
  p.category,
  p.stock_quantity,
  p.reorder_point,
  p.reorder_quantity,
  p.price,
  p.purchase_price,
  CASE
    WHEN p.stock_quantity = 0 THEN 'out_of_stock'
    WHEN p.stock_quantity <= p.reorder_point THEN 'low_stock'
    ELSE 'in_stock'
  END AS stock_status
FROM public.products p
WHERE p.stock_quantity <= p.reorder_point OR p.stock_quantity = 0
ORDER BY p.stock_quantity ASC, p.reorder_point DESC;

GRANT SELECT ON public.low_stock_products TO authenticated;

-- =============================================================================
-- ASB-011: Fix rate limiting table and function
-- =============================================================================
DROP POLICY IF EXISTS "System can manage rate limiting" ON public.rate_limiting;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rate_limiting_user_endpoint_unique
  ON public.rate_limiting(user_id, endpoint);

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id uuid,
  p_endpoint text,
  p_max_requests integer DEFAULT 100,
  p_window_minutes integer DEFAULT 15
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_window_start timestamptz;
  v_request_count integer;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_user_id THEN
    RETURN false;
  END IF;

  v_window_start := now() - (p_window_minutes || ' minutes')::interval;

  INSERT INTO public.rate_limiting (user_id, endpoint, request_count, window_start)
  VALUES (p_user_id, p_endpoint, 1, now())
  ON CONFLICT (user_id, endpoint)
  DO UPDATE SET
    request_count = CASE
      WHEN rate_limiting.window_start < v_window_start THEN 1
      ELSE rate_limiting.request_count + 1
    END,
    window_start = CASE
      WHEN rate_limiting.window_start < v_window_start THEN now()
      ELSE rate_limiting.window_start
    END
  RETURNING request_count INTO v_request_count;

  RETURN v_request_count <= p_max_requests;
END;
$$;

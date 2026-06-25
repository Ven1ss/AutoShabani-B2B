-- Allow approved users and admins to load the product catalog

CREATE OR REPLACE FUNCTION public.get_all_products_secure()
RETURNS TABLE (
  id uuid,
  name text,
  code text,
  oem_number text,
  brand text,
  cross_reference_1 text,
  cross_reference_2 text,
  category text,
  image_url text,
  price numeric,
  purchase_price numeric,
  stock_quantity integer,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_admin boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  is_admin := public.has_role(auth.uid(), 'admin'::app_role);

  IF NOT is_admin AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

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
    p.image_url,
    p.price,
    CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END AS purchase_price,
    p.stock_quantity,
    p.created_at,
    p.updated_at
  FROM public.products p
  ORDER BY p.price;
END;
$$;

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
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  is_admin := public.has_role(auth.uid(), 'admin'::app_role);

  IF NOT is_admin AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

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

-- Ensure rate limiting ON CONFLICT works (required for check_rate_limit RPC)
CREATE UNIQUE INDEX IF NOT EXISTS idx_rate_limiting_user_endpoint_unique
  ON public.rate_limiting(user_id, endpoint);

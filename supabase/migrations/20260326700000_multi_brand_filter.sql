-- Multi-brand filtering: brands are matched with OR (any selected brand).

DROP FUNCTION IF EXISTS public.filter_products_secure(text, text, text);
DROP FUNCTION IF EXISTS public.filter_products_secure(text, text, text, text[]);

CREATE OR REPLACE FUNCTION public.filter_products_secure(
  p_search_term text DEFAULT NULL,
  p_brands text[] DEFAULT NULL,
  p_category text DEFAULT NULL
)
RETURNS TABLE (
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
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_privileged boolean;
  is_admin boolean;
  normalized_term text;
  category_filter text;
  brand_filters text[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;

  is_admin := public.has_role(auth.uid(), 'admin'::app_role);
  is_privileged := public.is_admin_or_viewer(auth.uid());

  IF NOT is_privileged AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

  IF p_brands IS NOT NULL AND array_length(p_brands, 1) IS NOT NULL THEN
    SELECT array_agg(DISTINCT lower(trim(b)))
    INTO brand_filters
    FROM unnest(p_brands) AS b
    WHERE trim(COALESCE(b, '')) <> '';
  ELSE
    brand_filters := NULL;
  END IF;

  category_filter := lower(trim(COALESCE(p_category, '')));
  IF category_filter = '' THEN
    category_filter := NULL;
  END IF;

  normalized_term := NULLIF(public.normalize_search_text(COALESCE(p_search_term, '')), '');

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
    (brand_filters IS NULL OR lower(trim(p.brand)) = ANY (brand_filters))
    AND (category_filter IS NULL OR lower(trim(COALESCE(p.category, ''))) = category_filter)
    AND (
      normalized_term IS NULL
      OR COALESCE(p.search_code, '') ILIKE '%' || normalized_term || '%'
      OR COALESCE(p.search_name, '') ILIKE '%' || normalized_term || '%'
      OR COALESCE(p.search_brand, '') ILIKE '%' || normalized_term || '%'
      OR COALESCE(p.search_oem, '') ILIKE '%' || normalized_term || '%'
      OR COALESCE(p.search_cross_ref, '') ILIKE '%' || normalized_term || '%'
      OR COALESCE(p.search_hidden_refs, '') ILIKE '%' || normalized_term || '%'
    )
  ORDER BY p.price;
END;
$$;

GRANT EXECUTE ON FUNCTION public.filter_products_secure(text, text[], text) TO authenticated;

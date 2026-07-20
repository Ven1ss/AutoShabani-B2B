-- Fix brand/category matching: trim + case-insensitive so all products for a brand are returned.
-- Also normalize filter option lists by lower(trim(...)).

CREATE OR REPLACE FUNCTION public.filter_products_secure(
  p_search_term text DEFAULT NULL,
  p_brand text DEFAULT NULL,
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
  brand_filter text;
  category_filter text;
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

  brand_filter := lower(trim(COALESCE(p_brand, '')));
  IF brand_filter = '' THEN
    brand_filter := NULL;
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
    (brand_filter IS NULL OR lower(trim(p.brand)) = brand_filter)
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

CREATE OR REPLACE FUNCTION public.get_catalog_filter_options_secure()
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_privileged boolean;
  result json;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN json_build_object('brands', '[]'::json, 'categories', '[]'::json);
  END IF;

  is_privileged := public.is_admin_or_viewer(auth.uid());

  IF NOT is_privileged AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.status = 'approved'
  ) THEN
    RETURN json_build_object('brands', '[]'::json, 'categories', '[]'::json);
  END IF;

  SELECT json_build_object(
    'brands', COALESCE((
      SELECT json_agg(display_brand ORDER BY display_brand)
      FROM (
        SELECT MIN(trim(p.brand)) AS display_brand
        FROM public.products p
        WHERE p.brand IS NOT NULL AND trim(p.brand) <> ''
        GROUP BY lower(trim(p.brand))
      ) brands
    ), '[]'::json),
    'categories', COALESCE((
      SELECT json_agg(display_category ORDER BY display_category)
      FROM (
        SELECT MIN(trim(p.category)) AS display_category
        FROM public.products p
        WHERE p.category IS NOT NULL AND trim(p.category) <> ''
        GROUP BY lower(trim(p.category))
      ) categories
    ), '[]'::json)
  ) INTO result;

  RETURN result;
END;
$$;

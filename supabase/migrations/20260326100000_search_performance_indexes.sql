-- Speed up product search: indexed normalized columns + faster search_products_secure

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_code text
  GENERATED ALWAYS AS (upper(replace(code, ' ', ''))) STORED;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_name text
  GENERATED ALWAYS AS (upper(replace(name, ' ', ''))) STORED;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_brand text
  GENERATED ALWAYS AS (upper(replace(brand, ' ', ''))) STORED;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_oem text
  GENERATED ALWAYS AS (upper(replace(coalesce(oem_number, ''), ' ', ''))) STORED;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_cross_ref text
  GENERATED ALWAYS AS (
    upper(replace(coalesce(cross_reference_1, '') || coalesce(cross_reference_2, ''), ' ', ''))
  ) STORED;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS search_hidden_refs text
  GENERATED ALWAYS AS (upper(replace(coalesce(hidden_references, ''), ' ', ''))) STORED;

CREATE INDEX IF NOT EXISTS idx_products_search_code_trgm
  ON public.products USING gin (search_code gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_search_name_trgm
  ON public.products USING gin (search_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_search_brand_trgm
  ON public.products USING gin (search_brand gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_search_oem_trgm
  ON public.products USING gin (search_oem gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_search_cross_ref_trgm
  ON public.products USING gin (search_cross_ref gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_search_hidden_refs_trgm
  ON public.products USING gin (search_hidden_refs gin_trgm_ops);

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

  IF normalized_term = '' THEN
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
    p.price,
    CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END AS purchase_price,
    p.stock_quantity,
    p.image_url,
    p.created_at,
    p.updated_at
  FROM public.products p
  WHERE
    p.search_code ILIKE '%' || normalized_term || '%'
    OR p.search_name ILIKE '%' || normalized_term || '%'
    OR p.search_brand ILIKE '%' || normalized_term || '%'
    OR p.search_oem ILIKE '%' || normalized_term || '%'
    OR p.search_cross_ref ILIKE '%' || normalized_term || '%'
    OR p.search_hidden_refs ILIKE '%' || normalized_term || '%'
  ORDER BY p.price
  LIMIT 250;
END;
$$;

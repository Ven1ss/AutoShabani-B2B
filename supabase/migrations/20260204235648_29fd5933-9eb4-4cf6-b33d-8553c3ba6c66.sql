-- First add the hidden_references column if it doesn't exist
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS hidden_references text;

-- Recreate the search_products_secure function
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
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_term text;
BEGIN
  normalized_term := normalize_search_text(search_term);
  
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
    p.purchase_price,
    p.stock_quantity,
    p.image_url,
    p.created_at,
    p.updated_at
  FROM products p
  WHERE 
    normalize_search_text(p.name) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(p.code) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(COALESCE(p.oem_number, '')) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(p.brand) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(COALESCE(p.cross_reference_1, '')) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(COALESCE(p.cross_reference_2, '')) ILIKE '%' || normalized_term || '%'
    OR normalize_search_text(COALESCE(p.hidden_references, '')) ILIKE '%' || normalized_term || '%';
END;
$$;
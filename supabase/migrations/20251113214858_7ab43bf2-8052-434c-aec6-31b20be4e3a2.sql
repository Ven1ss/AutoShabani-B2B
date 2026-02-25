-- Fix the search function to set search_path for security
DROP FUNCTION IF EXISTS search_products(TEXT);

CREATE OR REPLACE FUNCTION search_products(search_term TEXT)
RETURNS SETOF products AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM products
  WHERE 
    normalize_search_text(name) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(code) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(oem_number) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(brand) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(cross_reference_1) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(cross_reference_2) ILIKE '%' || normalize_search_text(search_term) || '%'
  ORDER BY name;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public';

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION search_products(TEXT) TO authenticated;
-- Create a secure view for products that excludes sensitive admin data
CREATE OR REPLACE VIEW public.products_public AS
SELECT 
  id,
  name,
  code,
  oem_number,
  brand,
  cross_reference_1,
  cross_reference_2,
  category,
  image_url,
  price,
  stock_quantity,
  created_at,
  updated_at
FROM public.products;

-- Grant access to the view
GRANT SELECT ON public.products_public TO authenticated;

-- Update the products table RLS - remove public access, keep admin-only
DROP POLICY IF EXISTS "Approved users can view products" ON public.products;

-- Create new policy for admins only on full products table (with purchase_price)
CREATE POLICY "Only admins can view full products data" 
ON public.products 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create RLS for the view to allow approved users
ALTER VIEW public.products_public SET (security_invoker = on);

-- Create policy for approved users to access the view through products table
-- Note: Views inherit security from the underlying table, so we need a different approach
-- We'll create a function to get products for approved users

CREATE OR REPLACE FUNCTION public.get_products_for_user()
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
  stock_quantity integer,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if user is approved
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- Return products without purchase_price for regular users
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
    p.stock_quantity,
    p.created_at,
    p.updated_at
  FROM products p
  ORDER BY p.price;
END;
$$;

-- Create a similar function for search that also hides purchase_price
CREATE OR REPLACE FUNCTION public.search_products_secure(search_term text)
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
  -- Check if user is approved
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- Check if user is admin
  is_admin := has_role(auth.uid(), 'admin'::app_role);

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
    CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END as purchase_price,
    p.stock_quantity,
    p.created_at,
    p.updated_at
  FROM products p
  WHERE 
    normalize_search_text(p.name) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(p.code) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(p.oem_number) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(p.brand) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(p.cross_reference_1) ILIKE '%' || normalize_search_text(search_term) || '%'
    OR normalize_search_text(p.cross_reference_2) ILIKE '%' || normalize_search_text(search_term) || '%'
  ORDER BY p.price;
END;
$$;

-- Function to get all products with proper security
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
  -- Check if user is approved
  IF NOT EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.status = 'approved'
  ) THEN
    RETURN;
  END IF;

  -- Check if user is admin
  is_admin := has_role(auth.uid(), 'admin'::app_role);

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
    CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END as purchase_price,
    p.stock_quantity,
    p.created_at,
    p.updated_at
  FROM products p
  ORDER BY p.price;
END;
$$;
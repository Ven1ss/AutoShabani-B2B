-- Create secure function to get cart items with products
-- This bypasses RLS to allow approved users to see products in their cart
CREATE OR REPLACE FUNCTION public.get_cart_items_secure()
RETURNS TABLE (
  id uuid,
  quantity integer,
  product_id uuid,
  user_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  product jsonb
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

  -- Return cart items with product data
  RETURN QUERY
  SELECT 
    ci.id,
    ci.quantity,
    ci.product_id,
    ci.user_id,
    ci.created_at,
    ci.updated_at,
    jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'code', p.code,
      'oem_number', p.oem_number,
      'brand', p.brand,
      'cross_reference_1', p.cross_reference_1,
      'cross_reference_2', p.cross_reference_2,
      'category', p.category,
      'image_url', p.image_url,
      'price', p.price,
      'purchase_price', CASE WHEN is_admin THEN p.purchase_price ELSE NULL::numeric END,
      'stock_quantity', p.stock_quantity,
      'created_at', p.created_at,
      'updated_at', p.updated_at
    ) as product
  FROM cart_items ci
  INNER JOIN products p ON ci.product_id = p.id
  WHERE ci.user_id = auth.uid();
END;
$$;

-- Also add RLS policy to allow products to be accessed when joined through cart_items
-- This provides a fallback if the function approach doesn't work
DROP POLICY IF EXISTS "Approved users can view products in their cart" ON public.products;
CREATE POLICY "Approved users can view products in their cart"
  ON public.products FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.cart_items
      WHERE cart_items.product_id = products.id
      AND cart_items.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.status = 'approved'
    )
  );

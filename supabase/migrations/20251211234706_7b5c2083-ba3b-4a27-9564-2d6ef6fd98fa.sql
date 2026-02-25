-- Create helper function to check if user is admin or viewer
CREATE OR REPLACE FUNCTION public.is_admin_or_viewer(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'viewer')
  )
$$;

-- Update profiles SELECT policy to include viewers
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins and viewers can view all profiles" 
ON public.profiles 
FOR SELECT 
USING (is_admin_or_viewer(auth.uid()) OR auth.uid() = id);

-- Update products SELECT policy to include viewers  
DROP POLICY IF EXISTS "Only admins can view full products data" ON public.products;
CREATE POLICY "Admins and viewers can view full products data" 
ON public.products 
FOR SELECT 
USING (is_admin_or_viewer(auth.uid()));

-- Update orders SELECT policy to include viewers
DROP POLICY IF EXISTS "Admins can view all orders" ON public.orders;
CREATE POLICY "Admins and viewers can view all orders" 
ON public.orders 
FOR SELECT 
USING (is_admin_or_viewer(auth.uid()) OR auth.uid() = user_id);

-- Update order_items SELECT policy to include viewers
DROP POLICY IF EXISTS "Admins can view all order items" ON public.order_items;
CREATE POLICY "Admins and viewers can view all order items" 
ON public.order_items 
FOR SELECT 
USING (
  is_admin_or_viewer(auth.uid()) OR 
  EXISTS (
    SELECT 1 FROM orders 
    WHERE orders.id = order_items.order_id 
    AND orders.user_id = auth.uid()
  )
);

-- Update user_roles SELECT policy to include viewers
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
CREATE POLICY "Users can view own roles or admins/viewers can view all" 
ON public.user_roles 
FOR SELECT 
USING (auth.uid() = user_id OR is_admin_or_viewer(auth.uid()));
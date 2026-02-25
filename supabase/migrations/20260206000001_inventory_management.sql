-- Create stock_history table to track stock changes
CREATE TABLE IF NOT EXISTS public.stock_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  previous_quantity INTEGER NOT NULL,
  new_quantity INTEGER NOT NULL,
  change_type TEXT NOT NULL, -- 'sale', 'restock', 'adjustment', 'initial'
  order_id UUID REFERENCES public.orders(id),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES public.profiles(id)
);

-- Enable RLS
ALTER TABLE public.stock_history ENABLE ROW LEVEL SECURITY;

-- Policies for stock_history
CREATE POLICY "Admins can view all stock history"
  ON public.stock_history FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert stock history"
  ON public.stock_history FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Create function to automatically log stock changes
CREATE OR REPLACE FUNCTION public.log_stock_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF OLD.stock_quantity IS DISTINCT FROM NEW.stock_quantity THEN
    INSERT INTO public.stock_history (
      product_id,
      previous_quantity,
      new_quantity,
      change_type,
      created_by
    )
    VALUES (
      NEW.id,
      OLD.stock_quantity,
      NEW.stock_quantity,
      CASE 
        WHEN NEW.stock_quantity > OLD.stock_quantity THEN 'restock'
        WHEN NEW.stock_quantity < OLD.stock_quantity THEN 'sale'
        ELSE 'adjustment'
      END,
      auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger to log stock changes
DROP TRIGGER IF EXISTS stock_change_trigger ON public.products;
CREATE TRIGGER stock_change_trigger
  AFTER UPDATE OF stock_quantity ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.log_stock_change();

-- Add reorder_point and reorder_quantity to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS reorder_point INTEGER DEFAULT 10,
ADD COLUMN IF NOT EXISTS reorder_quantity INTEGER DEFAULT 50;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_stock_history_product_id ON public.stock_history(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_history_created_at ON public.stock_history(created_at);
CREATE INDEX IF NOT EXISTS idx_products_stock_quantity ON public.products(stock_quantity);
CREATE INDEX IF NOT EXISTS idx_products_reorder_point ON public.products(reorder_point);

-- Create view for low stock products
CREATE OR REPLACE VIEW public.low_stock_products AS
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
  END as stock_status
FROM products p
WHERE p.stock_quantity <= p.reorder_point OR p.stock_quantity = 0
ORDER BY p.stock_quantity ASC, p.reorder_point DESC;

-- Grant access to the view
GRANT SELECT ON public.low_stock_products TO authenticated;

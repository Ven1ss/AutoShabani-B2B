-- Add customer notes table
CREATE TABLE IF NOT EXISTS public.customer_notes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.customer_notes ENABLE ROW LEVEL SECURITY;

-- Policies for customer_notes
CREATE POLICY "Admins can view all customer notes"
  ON public.customer_notes FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert customer notes"
  ON public.customer_notes FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update customer notes"
  ON public.customer_notes FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete customer notes"
  ON public.customer_notes FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Add credit_limit to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS credit_limit DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS payment_terms TEXT DEFAULT 'Net 30';

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_customer_notes_customer_id ON public.customer_notes(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_notes_created_at ON public.customer_notes(created_at);

-- Create view for customer order summary
CREATE OR REPLACE VIEW public.customer_order_summary AS
SELECT 
  p.id as customer_id,
  p.company_name,
  p.email,
  p.phone,
  COUNT(DISTINCT o.id) as total_orders,
  COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.total_amount ELSE 0 END), 0) as total_revenue,
  COALESCE(SUM(CASE WHEN o.status = 'pending' THEN o.total_amount ELSE 0 END), 0) as pending_amount,
  MAX(o.created_at) as last_order_date,
  p.credit_limit,
  p.payment_terms
FROM profiles p
LEFT JOIN orders o ON o.user_id = p.id
WHERE p.status = 'approved'
GROUP BY p.id, p.company_name, p.email, p.phone, p.credit_limit, p.payment_terms;

-- Grant access to the view
GRANT SELECT ON public.customer_order_summary TO authenticated;

-- Create email_notifications table to track sent emails
CREATE TABLE IF NOT EXISTS public.email_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_email TEXT NOT NULL,
  notification_type TEXT NOT NULL, -- 'order_confirmation', 'shipping', 'stock_alert', 'order_status'
  subject TEXT NOT NULL,
  order_id UUID REFERENCES public.orders(id),
  product_id UUID REFERENCES public.products(id),
  sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'sent', -- 'sent', 'failed', 'pending'
  error_message TEXT
);

-- Enable RLS
ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;

-- Policies for email_notifications
CREATE POLICY "Admins can view all email notifications"
  ON public.email_notifications FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Create function to send order confirmation email
CREATE OR REPLACE FUNCTION public.send_order_confirmation_email(order_uuid UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  order_data RECORD;
  customer_data RECORD;
  order_items_data JSONB;
  function_url TEXT;
BEGIN
  -- Get order data
  SELECT o.*, p.email, p.company_name
  INTO order_data
  FROM orders o
  JOIN profiles p ON p.id = o.user_id
  WHERE o.id = order_uuid;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Get order items
  SELECT jsonb_agg(
    jsonb_build_object(
      'name', pr.name,
      'code', pr.code,
      'brand', pr.brand,
      'quantity', oi.quantity,
      'price', oi.price
    )
  )
  INTO order_items_data
  FROM order_items oi
  JOIN products pr ON pr.id = oi.product_id
  WHERE oi.order_id = order_uuid;

  -- Call edge function
  function_url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-order-confirmation';
  
  PERFORM net.http_post(
    url := function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := jsonb_build_object(
      'customerEmail', order_data.email,
      'companyName', order_data.company_name,
      'orderId', order_data.id::text,
      'orderDate', order_data.created_at::text,
      'totalAmount', order_data.total_amount,
      'paymentMethod', order_data.payment_method,
      'items', order_items_data
    )
  );

  -- Log notification
  INSERT INTO email_notifications (recipient_email, notification_type, subject, order_id, status)
  VALUES (
    order_data.email,
    'order_confirmation',
    'Order Confirmation #' || substring(order_data.id::text, 1, 8),
    order_uuid,
    'sent'
  );
EXCEPTION
  WHEN OTHERS THEN
    -- Log error
    INSERT INTO email_notifications (recipient_email, notification_type, subject, order_id, status, error_message)
    VALUES (
      order_data.email,
      'order_confirmation',
      'Order Confirmation #' || substring(order_data.id::text, 1, 8),
      order_uuid,
      'failed',
      SQLERRM
    );
END;
$$;

-- Create trigger to send order confirmation when order is created
CREATE OR REPLACE FUNCTION public.trigger_order_confirmation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Send confirmation email asynchronously
  PERFORM send_order_confirmation_email(NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS order_created_email_trigger ON public.orders;
CREATE TRIGGER order_created_email_trigger
  AFTER INSERT ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_order_confirmation();

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_email_notifications_order_id ON public.email_notifications(order_id);
CREATE INDEX IF NOT EXISTS idx_email_notifications_sent_at ON public.email_notifications(sent_at);

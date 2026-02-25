-- Drop existing views
DROP VIEW IF EXISTS public.ai_top_customers;
DROP VIEW IF EXISTS public.ai_unpaid_orders;
DROP VIEW IF EXISTS public.ai_product_margins;
DROP VIEW IF EXISTS public.ai_inactive_customers;
DROP VIEW IF EXISTS public.ai_slow_moving_stock;

-- Recreate views with SECURITY INVOKER (explicit)
CREATE VIEW public.ai_top_customers 
WITH (security_invoker = true) AS
SELECT 
    p.id as customer_id,
    p.company_name,
    p.email,
    p.phone,
    COUNT(o.id) as total_orders,
    COALESCE(SUM(o.total_amount), 0) as total_revenue,
    MAX(o.created_at) as last_order_date
FROM profiles p
LEFT JOIN orders o ON o.user_id = p.id AND o.status = 'completed'
WHERE p.status = 'approved'
GROUP BY p.id, p.company_name, p.email, p.phone
ORDER BY total_revenue DESC;

CREATE VIEW public.ai_unpaid_orders 
WITH (security_invoker = true) AS
SELECT 
    o.id as order_id,
    o.created_at,
    o.total_amount,
    o.payment_method,
    p.company_name,
    p.email,
    p.phone
FROM orders o
JOIN profiles p ON p.id = o.user_id
WHERE o.status = 'pending'
ORDER BY o.created_at DESC;

CREATE VIEW public.ai_product_margins 
WITH (security_invoker = true) AS
SELECT 
    id,
    name,
    code,
    brand,
    category,
    price,
    purchase_price,
    (price - purchase_price) as margin,
    CASE WHEN price > 0 THEN ROUND(((price - purchase_price) / price * 100)::numeric, 2) ELSE 0 END as margin_percentage,
    stock_quantity
FROM products
ORDER BY margin_percentage ASC;

CREATE VIEW public.ai_inactive_customers 
WITH (security_invoker = true) AS
SELECT 
    p.id as customer_id,
    p.company_name,
    p.email,
    p.phone,
    MAX(o.created_at) as last_order_date,
    EXTRACT(DAY FROM (now() - MAX(o.created_at))) as days_since_last_order
FROM profiles p
LEFT JOIN orders o ON o.user_id = p.id
WHERE p.status = 'approved'
GROUP BY p.id, p.company_name, p.email, p.phone
HAVING MAX(o.created_at) IS NULL OR MAX(o.created_at) < now() - interval '30 days'
ORDER BY last_order_date DESC NULLS LAST;

CREATE VIEW public.ai_slow_moving_stock 
WITH (security_invoker = true) AS
SELECT 
    pr.id,
    pr.name,
    pr.code,
    pr.brand,
    pr.stock_quantity,
    pr.price,
    pr.purchase_price,
    (pr.stock_quantity * pr.purchase_price) as stock_value,
    COALESCE(SUM(oi.quantity), 0) as total_sold_last_90_days
FROM products pr
LEFT JOIN order_items oi ON oi.product_id = pr.id
LEFT JOIN orders o ON o.id = oi.order_id AND o.created_at > now() - interval '90 days'
WHERE pr.stock_quantity > 0
GROUP BY pr.id, pr.name, pr.code, pr.brand, pr.stock_quantity, pr.price, pr.purchase_price
HAVING COALESCE(SUM(oi.quantity), 0) < 5
ORDER BY stock_value DESC;

-- Grant select on views to authenticated users
GRANT SELECT ON public.ai_top_customers TO authenticated;
GRANT SELECT ON public.ai_unpaid_orders TO authenticated;
GRANT SELECT ON public.ai_product_margins TO authenticated;
GRANT SELECT ON public.ai_inactive_customers TO authenticated;
GRANT SELECT ON public.ai_slow_moving_stock TO authenticated;
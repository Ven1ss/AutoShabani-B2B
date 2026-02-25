-- Add category to products table
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text;

-- Add payment method and comment to orders table
DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM ('cash', 'bank');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method payment_method NOT NULL DEFAULT 'cash';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS comment text;
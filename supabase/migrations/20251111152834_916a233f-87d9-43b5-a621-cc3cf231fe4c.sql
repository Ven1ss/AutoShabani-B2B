-- Fix the normalize_search_text function with proper search_path
CREATE OR REPLACE FUNCTION normalize_search_text(text_input TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN UPPER(REPLACE(text_input, ' ', ''));
END;
$$;
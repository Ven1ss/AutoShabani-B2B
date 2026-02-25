-- Create a function to normalize text for search (remove spaces and convert to uppercase)
CREATE OR REPLACE FUNCTION normalize_search_text(text_input TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN UPPER(REPLACE(text_input, ' ', ''));
END;
$$;
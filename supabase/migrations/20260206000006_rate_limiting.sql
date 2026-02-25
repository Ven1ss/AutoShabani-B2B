-- Create rate_limiting table
CREATE TABLE IF NOT EXISTS public.rate_limiting (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.rate_limiting ENABLE ROW LEVEL SECURITY;

-- Policies for rate_limiting
CREATE POLICY "Users can view own rate limit data"
  ON public.rate_limiting FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "System can manage rate limiting"
  ON public.rate_limiting FOR ALL
  USING (true)
  WITH CHECK (true);

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_rate_limiting_user_endpoint ON public.rate_limiting(user_id, endpoint);
CREATE INDEX IF NOT EXISTS idx_rate_limiting_window_start ON public.rate_limiting(window_start);

-- Function to check and update rate limit
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_user_id UUID,
  p_endpoint TEXT,
  p_max_requests INTEGER DEFAULT 100,
  p_window_minutes INTEGER DEFAULT 15
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_window_start TIMESTAMP WITH TIME ZONE;
  v_request_count INTEGER;
BEGIN
  -- Calculate window start
  v_window_start := now() - (p_window_minutes || ' minutes')::INTERVAL;

  -- Get or create rate limit record
  INSERT INTO public.rate_limiting (user_id, endpoint, request_count, window_start)
  VALUES (p_user_id, p_endpoint, 1, now())
  ON CONFLICT (user_id, endpoint) 
  DO UPDATE SET
    request_count = CASE
      WHEN rate_limiting.window_start < v_window_start THEN 1
      ELSE rate_limiting.request_count + 1
    END,
    window_start = CASE
      WHEN rate_limiting.window_start < v_window_start THEN now()
      ELSE rate_limiting.window_start
    END
  RETURNING request_count INTO v_request_count;

  -- Check if limit exceeded
  RETURN v_request_count <= p_max_requests;
END;
$$;

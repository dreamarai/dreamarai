-- Create table to track subscription tier conversions
CREATE TABLE public.subscription_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  from_tier TEXT NOT NULL DEFAULT 'free',
  to_tier TEXT NOT NULL,
  conversion_type TEXT NOT NULL, -- 'upgrade', 'downgrade', 'churn'
  source TEXT, -- 'stripe', 'revenuecat', 'manual'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.subscription_conversions ENABLE ROW LEVEL SECURITY;

-- Users can view their own conversions
CREATE POLICY "Users can view own conversions"
ON public.subscription_conversions
FOR SELECT
USING (auth.uid() = user_id);

-- Service role can insert (from webhooks/edge functions)
CREATE POLICY "Service role can insert conversions"
ON public.subscription_conversions
FOR INSERT
WITH CHECK (true);

-- Create index for analytics queries
CREATE INDEX idx_subscription_conversions_created_at ON public.subscription_conversions(created_at);
CREATE INDEX idx_subscription_conversions_type ON public.subscription_conversions(conversion_type, from_tier, to_tier);

-- Function to get conversion rates
CREATE OR REPLACE FUNCTION public.get_conversion_rates(
  start_date TIMESTAMPTZ DEFAULT now() - interval '30 days',
  end_date TIMESTAMPTZ DEFAULT now()
)
RETURNS TABLE (
  from_tier TEXT,
  to_tier TEXT,
  conversion_count BIGINT,
  conversion_type TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    from_tier,
    to_tier,
    COUNT(*) as conversion_count,
    conversion_type
  FROM public.subscription_conversions
  WHERE created_at BETWEEN start_date AND end_date
  GROUP BY from_tier, to_tier, conversion_type
  ORDER BY conversion_count DESC;
$$;
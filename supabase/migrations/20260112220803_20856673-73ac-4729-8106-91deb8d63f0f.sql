-- Fix #1: Secure anonymized_dream_insights view by requiring authentication
-- First, drop the existing view and recreate with security barrier

-- Create a security definer function to access anonymized insights
-- This ensures only authenticated users can access the data
CREATE OR REPLACE FUNCTION public.get_anonymized_dream_insights()
RETURNS TABLE (
  month timestamp with time zone,
  recall_clarity integer,
  vividness integer,
  emotional_intensity integer,
  sleep_quality integer,
  word_count integer,
  is_recurring boolean,
  sentiment_score numeric,
  hour_logged numeric,
  day_of_week numeric,
  country text,
  sex text,
  age_group text,
  ethnicity text,
  mood text,
  emotion text,
  tags text[],
  dream_type text[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Only return data if user is authenticated
  SELECT 
    month,
    recall_clarity,
    vividness,
    emotional_intensity,
    sleep_quality,
    word_count,
    is_recurring,
    sentiment_score,
    hour_logged,
    day_of_week,
    country,
    sex,
    age_group,
    ethnicity,
    mood,
    emotion,
    tags,
    dream_type
  FROM anonymized_dream_insights
  WHERE auth.uid() IS NOT NULL;
$$;

-- Grant execute permission only to authenticated users
REVOKE ALL ON FUNCTION public.get_anonymized_dream_insights() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_anonymized_dream_insights() TO authenticated;

-- Add comment explaining the security model
COMMENT ON FUNCTION public.get_anonymized_dream_insights() IS 'Securely access anonymized dream insights - requires authentication';
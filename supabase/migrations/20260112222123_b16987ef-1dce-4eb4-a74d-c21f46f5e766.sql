
-- Create a security definer function to check research access
CREATE OR REPLACE FUNCTION public.can_access_research_data()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND research_consent = true
  )
$$;

-- Drop existing function to recreate with auth check
DROP FUNCTION IF EXISTS public.get_anonymized_dream_insights();

-- Recreate function that requires authentication AND research consent
CREATE OR REPLACE FUNCTION public.get_anonymized_dream_insights()
RETURNS TABLE (
  month text,
  recall_clarity integer,
  vividness integer,
  emotional_intensity integer,
  sleep_quality integer,
  word_count integer,
  is_recurring boolean,
  sentiment_score numeric,
  hour_logged double precision,
  day_of_week double precision,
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
  WHERE auth.uid() IS NOT NULL
    AND public.can_access_research_data();
$$;

-- Revoke direct access to the view from anonymous users
REVOKE ALL ON public.anonymized_dream_insights FROM anon;

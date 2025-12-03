-- Create function to get mood distribution globally or by country (bypasses RLS for aggregation)
CREATE OR REPLACE FUNCTION public.get_mood_trends(country_filter text DEFAULT NULL)
RETURNS TABLE(mood text, mood_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT emotion as mood, COUNT(*) as mood_count
  FROM dreams
  WHERE emotion IS NOT NULL
    AND (country_filter IS NULL OR country = country_filter)
  GROUP BY emotion
  ORDER BY mood_count DESC
  LIMIT 5;
$$;
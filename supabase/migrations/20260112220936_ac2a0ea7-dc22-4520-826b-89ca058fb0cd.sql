-- Fix get_dream_country_stats to only count public dreams
CREATE OR REPLACE FUNCTION public.get_dream_country_stats()
RETURNS TABLE(country text, dream_count bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT country, COUNT(*) as dream_count
  FROM dreams
  WHERE country IS NOT NULL
    AND is_public = true  -- Only count public dreams
  GROUP BY country;
$$;
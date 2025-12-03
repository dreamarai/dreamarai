-- Create function to get dream counts by country (bypasses RLS for aggregation)
CREATE OR REPLACE FUNCTION public.get_dream_country_stats()
RETURNS TABLE(country text, dream_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT country, COUNT(*) as dream_count
  FROM dreams
  WHERE country IS NOT NULL
  GROUP BY country;
$$;

-- Create function to get trending tags globally or by country (bypasses RLS for aggregation)
CREATE OR REPLACE FUNCTION public.get_trending_tags(country_filter text DEFAULT NULL)
RETURNS TABLE(tag text, tag_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT unnest(tags) as tag, COUNT(*) as tag_count
  FROM dreams
  WHERE tags IS NOT NULL
    AND (country_filter IS NULL OR country = country_filter)
  GROUP BY unnest(tags)
  ORDER BY tag_count DESC
  LIMIT 10;
$$;
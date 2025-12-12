
-- Drop and recreate get_trending_tags to weight recent dreams more heavily
CREATE OR REPLACE FUNCTION get_trending_tags(country_filter text DEFAULT NULL)
RETURNS TABLE(tag text, tag_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    unnest(d.tags) as tag,
    -- Weight recent dreams more: last 7 days = 3x, last 30 days = 2x, older = 1x
    SUM(
      CASE 
        WHEN d.created_at > NOW() - INTERVAL '7 days' THEN 3
        WHEN d.created_at > NOW() - INTERVAL '30 days' THEN 2
        ELSE 1
      END
    )::bigint as tag_count
  FROM dreams d
  WHERE d.tags IS NOT NULL 
    AND array_length(d.tags, 1) > 0
    AND (country_filter IS NULL OR d.country = country_filter)
  GROUP BY unnest(d.tags)
  ORDER BY tag_count DESC, tag ASC
  LIMIT 10;
END;
$$;

-- Also update get_mood_trends to weight recent dreams
CREATE OR REPLACE FUNCTION get_mood_trends(country_filter text DEFAULT NULL)
RETURNS TABLE(mood text, mood_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    d.mood,
    -- Weight recent dreams more: last 7 days = 3x, last 30 days = 2x, older = 1x
    SUM(
      CASE 
        WHEN d.created_at > NOW() - INTERVAL '7 days' THEN 3
        WHEN d.created_at > NOW() - INTERVAL '30 days' THEN 2
        ELSE 1
      END
    )::bigint as mood_count
  FROM dreams d
  WHERE d.mood IS NOT NULL 
    AND d.mood != ''
    AND (country_filter IS NULL OR d.country = country_filter)
  GROUP BY d.mood
  ORDER BY mood_count DESC, mood ASC
  LIMIT 10;
END;
$$;

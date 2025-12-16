-- Drop and recreate the function with fallback periods
DROP FUNCTION IF EXISTS public.get_velocity_trending_tags(text);

CREATE OR REPLACE FUNCTION public.get_velocity_trending_tags(country_filter text DEFAULT NULL)
RETURNS TABLE(
  tag text,
  current_count bigint,
  baseline_avg numeric,
  velocity_score numeric,
  percentage_change numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result_count integer;
  current_period interval;
  baseline_period interval;
BEGIN
  -- Try 7 days first
  current_period := interval '7 days';
  baseline_period := interval '28 days';
  
  SELECT COUNT(*) INTO result_count
  FROM (
    SELECT t.tag, COUNT(*) as cnt
    FROM dreams d, unnest(d.tags) AS t(tag)
    WHERE d.created_at >= NOW() - current_period
      AND d.is_public = true
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY t.tag
    HAVING COUNT(*) >= 1
  ) sub;
  
  IF result_count > 0 THEN
    RETURN QUERY
    WITH current_tags AS (
      SELECT t.tag, COUNT(*) as current_count
      FROM dreams d, unnest(d.tags) AS t(tag)
      WHERE d.created_at >= NOW() - current_period
        AND d.is_public = true
        AND (country_filter IS NULL OR d.country = country_filter)
      GROUP BY t.tag
    ),
    baseline_tags AS (
      SELECT t.tag, COUNT(*)::numeric / 4 as avg_count
      FROM dreams d, unnest(d.tags) AS t(tag)
      WHERE d.created_at >= NOW() - baseline_period
        AND d.created_at < NOW() - current_period
        AND d.is_public = true
        AND (country_filter IS NULL OR d.country = country_filter)
      GROUP BY t.tag
    )
    SELECT 
      c.tag,
      c.current_count,
      COALESCE(b.avg_count, 0.1) as baseline_avg,
      (c.current_count::numeric / GREATEST(COALESCE(b.avg_count, 0.1), 0.1)) as velocity_score,
      CASE 
        WHEN COALESCE(b.avg_count, 0) > 0 
        THEN ((c.current_count::numeric - b.avg_count) / b.avg_count * 100)
        ELSE 0
      END as percentage_change
    FROM current_tags c
    LEFT JOIN baseline_tags b ON c.tag = b.tag
    ORDER BY velocity_score DESC, c.current_count DESC
    LIMIT 10;
    RETURN;
  END IF;
  
  -- Fall back to 14 days
  current_period := interval '14 days';
  baseline_period := interval '42 days';
  
  SELECT COUNT(*) INTO result_count
  FROM (
    SELECT t.tag, COUNT(*) as cnt
    FROM dreams d, unnest(d.tags) AS t(tag)
    WHERE d.created_at >= NOW() - current_period
      AND d.is_public = true
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY t.tag
    HAVING COUNT(*) >= 1
  ) sub;
  
  IF result_count > 0 THEN
    RETURN QUERY
    WITH current_tags AS (
      SELECT t.tag, COUNT(*) as current_count
      FROM dreams d, unnest(d.tags) AS t(tag)
      WHERE d.created_at >= NOW() - current_period
        AND d.is_public = true
        AND (country_filter IS NULL OR d.country = country_filter)
      GROUP BY t.tag
    ),
    baseline_tags AS (
      SELECT t.tag, COUNT(*)::numeric / 3 as avg_count
      FROM dreams d, unnest(d.tags) AS t(tag)
      WHERE d.created_at >= NOW() - baseline_period
        AND d.created_at < NOW() - current_period
        AND d.is_public = true
        AND (country_filter IS NULL OR d.country = country_filter)
      GROUP BY t.tag
    )
    SELECT 
      c.tag,
      c.current_count,
      COALESCE(b.avg_count, 0.1) as baseline_avg,
      (c.current_count::numeric / GREATEST(COALESCE(b.avg_count, 0.1), 0.1)) as velocity_score,
      CASE 
        WHEN COALESCE(b.avg_count, 0) > 0 
        THEN ((c.current_count::numeric - b.avg_count) / b.avg_count * 100)
        ELSE 0
      END as percentage_change
    FROM current_tags c
    LEFT JOIN baseline_tags b ON c.tag = b.tag
    ORDER BY velocity_score DESC, c.current_count DESC
    LIMIT 10;
    RETURN;
  END IF;
  
  -- Fall back to 30 days
  current_period := interval '30 days';
  baseline_period := interval '90 days';
  
  RETURN QUERY
  WITH current_tags AS (
    SELECT t.tag, COUNT(*) as current_count
    FROM dreams d, unnest(d.tags) AS t(tag)
    WHERE d.created_at >= NOW() - current_period
      AND d.is_public = true
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY t.tag
  ),
  baseline_tags AS (
    SELECT t.tag, COUNT(*)::numeric / 3 as avg_count
    FROM dreams d, unnest(d.tags) AS t(tag)
    WHERE d.created_at >= NOW() - baseline_period
      AND d.created_at < NOW() - current_period
      AND d.is_public = true
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY t.tag
  )
  SELECT 
    c.tag,
    c.current_count,
    COALESCE(b.avg_count, 0.1) as baseline_avg,
    (c.current_count::numeric / GREATEST(COALESCE(b.avg_count, 0.1), 0.1)) as velocity_score,
    CASE 
      WHEN COALESCE(b.avg_count, 0) > 0 
      THEN ((c.current_count::numeric - b.avg_count) / b.avg_count * 100)
      ELSE 0
    END as percentage_change
  FROM current_tags c
  LEFT JOIN baseline_tags b ON c.tag = b.tag
  ORDER BY velocity_score DESC, c.current_count DESC
  LIMIT 10;
END;
$$;
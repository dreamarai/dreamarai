-- Create a velocity-based trending function that compares last 24h vs 7-day baseline
CREATE OR REPLACE FUNCTION public.get_velocity_trending_tags(country_filter text DEFAULT NULL::text)
RETURNS TABLE(tag text, current_count bigint, baseline_avg numeric, velocity_score numeric, percentage_change numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH 
  -- Count tags in last 24 hours
  recent_tags AS (
    SELECT 
      unnest(d.tags) as tag,
      COUNT(*)::bigint as tag_count
    FROM dreams d
    WHERE d.tags IS NOT NULL 
      AND array_length(d.tags, 1) > 0
      AND d.created_at > NOW() - INTERVAL '24 hours'
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY unnest(d.tags)
  ),
  -- Calculate baseline: average daily count over previous 7 days (excluding last 24h)
  baseline_tags AS (
    SELECT 
      unnest(d.tags) as tag,
      (COUNT(*)::numeric / 7) as daily_avg
    FROM dreams d
    WHERE d.tags IS NOT NULL 
      AND array_length(d.tags, 1) > 0
      AND d.created_at > NOW() - INTERVAL '8 days'
      AND d.created_at <= NOW() - INTERVAL '24 hours'
      AND (country_filter IS NULL OR d.country = country_filter)
    GROUP BY unnest(d.tags)
  )
  SELECT 
    COALESCE(r.tag, b.tag) as tag,
    COALESCE(r.tag_count, 0) as current_count,
    COALESCE(b.daily_avg, 0.1) as baseline_avg, -- Use 0.1 as minimum to avoid division by zero
    -- Velocity score: current / baseline (higher = more trending)
    CASE 
      WHEN COALESCE(b.daily_avg, 0.1) > 0 
      THEN COALESCE(r.tag_count, 0)::numeric / GREATEST(COALESCE(b.daily_avg, 0.1), 0.1)
      ELSE COALESCE(r.tag_count, 0)::numeric
    END as velocity_score,
    -- Percentage change from baseline
    CASE 
      WHEN COALESCE(b.daily_avg, 0) > 0 
      THEN ((COALESCE(r.tag_count, 0)::numeric - b.daily_avg) / b.daily_avg) * 100
      WHEN COALESCE(r.tag_count, 0) > 0 
      THEN 100 -- New tag, treat as 100% increase
      ELSE 0
    END as percentage_change
  FROM recent_tags r
  FULL OUTER JOIN baseline_tags b ON r.tag = b.tag
  WHERE COALESCE(r.tag_count, 0) > 0 -- Only show tags with recent activity
  ORDER BY velocity_score DESC, current_count DESC
  LIMIT 10;
END;
$function$;
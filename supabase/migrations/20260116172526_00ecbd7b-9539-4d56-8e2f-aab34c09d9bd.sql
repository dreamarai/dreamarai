-- Recreate the view with security_invoker=on to respect RLS
-- Also add research_consent check directly in the view
DROP VIEW IF EXISTS public.anonymized_dream_insights;

CREATE VIEW public.anonymized_dream_insights
WITH (security_invoker=on) AS
SELECT 
    d.country,
    date_trunc('month'::text, d.created_at) AS month,
    p.sex,
    CASE
        WHEN p.date_of_birth IS NULL THEN 'unknown'::text
        WHEN EXTRACT(year FROM age(p.date_of_birth::timestamp with time zone)) < 18::numeric THEN '13-17'::text
        WHEN EXTRACT(year FROM age(p.date_of_birth::timestamp with time zone)) < 25::numeric THEN '18-24'::text
        WHEN EXTRACT(year FROM age(p.date_of_birth::timestamp with time zone)) < 35::numeric THEN '25-34'::text
        WHEN EXTRACT(year FROM age(p.date_of_birth::timestamp with time zone)) < 45::numeric THEN '35-44'::text
        WHEN EXTRACT(year FROM age(p.date_of_birth::timestamp with time zone)) < 55::numeric THEN '45-54'::text
        ELSE '55+'::text
    END AS age_group,
    p.ethnicity,
    d.mood,
    d.emotion,
    d.tags,
    d.dream_type,
    d.recall_clarity,
    d.vividness,
    d.emotional_intensity,
    d.sleep_quality,
    d.word_count,
    d.is_recurring,
    d.sentiment_score,
    EXTRACT(hour FROM d.logged_at) AS hour_logged,
    EXTRACT(dow FROM d.created_at) AS day_of_week
FROM dreams d
LEFT JOIN profiles p ON d.user_id = p.id
WHERE d.is_public = true
  AND p.research_consent = true;
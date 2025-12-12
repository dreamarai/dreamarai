-- Drop and recreate view with SECURITY INVOKER (default, safe)
DROP VIEW IF EXISTS public.anonymized_dream_insights;

CREATE VIEW public.anonymized_dream_insights 
WITH (security_invoker = true) AS
SELECT 
  d.country,
  DATE_TRUNC('month', d.created_at) as month,
  p.sex,
  CASE 
    WHEN p.date_of_birth IS NULL THEN 'unknown'
    WHEN EXTRACT(YEAR FROM AGE(p.date_of_birth)) < 18 THEN '13-17'
    WHEN EXTRACT(YEAR FROM AGE(p.date_of_birth)) < 25 THEN '18-24'
    WHEN EXTRACT(YEAR FROM AGE(p.date_of_birth)) < 35 THEN '25-34'
    WHEN EXTRACT(YEAR FROM AGE(p.date_of_birth)) < 45 THEN '35-44'
    WHEN EXTRACT(YEAR FROM AGE(p.date_of_birth)) < 55 THEN '45-54'
    ELSE '55+'
  END as age_group,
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
  EXTRACT(HOUR FROM d.logged_at) as hour_logged,
  EXTRACT(DOW FROM d.created_at) as day_of_week
FROM dreams d
LEFT JOIN profiles p ON d.user_id = p.id
WHERE d.is_public = true;
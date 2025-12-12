-- Add rich metadata columns to dreams table for enhanced data capture
ALTER TABLE public.dreams 
ADD COLUMN IF NOT EXISTS logged_at time without time zone,
ADD COLUMN IF NOT EXISTS recall_clarity integer CHECK (recall_clarity >= 1 AND recall_clarity <= 5),
ADD COLUMN IF NOT EXISTS vividness integer CHECK (vividness >= 1 AND vividness <= 5),
ADD COLUMN IF NOT EXISTS emotional_intensity integer CHECK (emotional_intensity >= 1 AND emotional_intensity <= 5),
ADD COLUMN IF NOT EXISTS dream_type text[], -- lucid, nightmare, recurring, prophetic, flying, falling, etc.
ADD COLUMN IF NOT EXISTS sleep_quality integer CHECK (sleep_quality >= 1 AND sleep_quality <= 5),
ADD COLUMN IF NOT EXISTS word_count integer,
ADD COLUMN IF NOT EXISTS estimated_duration_minutes integer,
ADD COLUMN IF NOT EXISTS is_recurring boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS recurring_theme_id uuid,
ADD COLUMN IF NOT EXISTS characters_count integer,
ADD COLUMN IF NOT EXISTS locations_count integer,
ADD COLUMN IF NOT EXISTS objects_count integer,
ADD COLUMN IF NOT EXISTS sentiment_score numeric(3,2); -- -1 to 1

-- Create dream_analytics table for tracking user interactions
CREATE TABLE IF NOT EXISTS public.dream_analytics (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  dream_id uuid REFERENCES public.dreams(id) ON DELETE CASCADE,
  event_type text NOT NULL, -- view, share, generate_image, generate_video, coach_analysis, etc.
  event_data jsonb DEFAULT '{}'::jsonb,
  session_id text,
  device_type text, -- ios, android, web
  app_version text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.dream_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own analytics" 
ON public.dream_analytics 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own analytics" 
ON public.dream_analytics 
FOR SELECT 
USING (auth.uid() = user_id);

-- Create dream_patterns table for recurring theme/symbol detection
CREATE TABLE IF NOT EXISTS public.dream_patterns (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  pattern_type text NOT NULL, -- recurring_dream, symbol, theme, character, location
  pattern_name text NOT NULL,
  pattern_description text,
  first_occurrence timestamp with time zone NOT NULL DEFAULT now(),
  last_occurrence timestamp with time zone NOT NULL DEFAULT now(),
  occurrence_count integer DEFAULT 1,
  associated_dream_ids uuid[] DEFAULT '{}',
  associated_emotions text[],
  associated_life_events text[],
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.dream_patterns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own patterns" 
ON public.dream_patterns 
FOR ALL 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create dream_feedback table for analysis quality tracking
CREATE TABLE IF NOT EXISTS public.dream_feedback (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  dream_id uuid REFERENCES public.dreams(id) ON DELETE CASCADE,
  analysis_id uuid REFERENCES public.dream_coach_analyses(id) ON DELETE CASCADE,
  feedback_type text NOT NULL, -- analysis_helpful, interpretation_accurate, insight_valuable
  rating integer CHECK (rating >= 1 AND rating <= 5),
  feedback_text text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.dream_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own feedback" 
ON public.dream_feedback 
FOR ALL 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create aggregated_dream_data view for anonymized research exports
CREATE OR REPLACE VIEW public.anonymized_dream_insights AS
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

-- Add indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_dreams_logged_at ON public.dreams(logged_at);
CREATE INDEX IF NOT EXISTS idx_dreams_dream_type ON public.dreams USING GIN(dream_type);
CREATE INDEX IF NOT EXISTS idx_dreams_is_recurring ON public.dreams(is_recurring);
CREATE INDEX IF NOT EXISTS idx_dream_analytics_event_type ON public.dream_analytics(event_type);
CREATE INDEX IF NOT EXISTS idx_dream_analytics_created_at ON public.dream_analytics(created_at);
CREATE INDEX IF NOT EXISTS idx_dream_patterns_pattern_type ON public.dream_patterns(pattern_type);
CREATE INDEX IF NOT EXISTS idx_dream_patterns_user_id ON public.dream_patterns(user_id);
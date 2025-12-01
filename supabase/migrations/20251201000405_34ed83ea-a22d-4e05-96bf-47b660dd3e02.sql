-- Update dreams table to add more fields for emotions, subscriptions, etc.
ALTER TABLE dreams 
ADD COLUMN IF NOT EXISTS emotion text,
ADD COLUMN IF NOT EXISTS has_face boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS has_watermark boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS generation_count integer DEFAULT 0;

-- Create subscription_tiers enum
CREATE TYPE subscription_tier AS ENUM ('free', 'premium', 'ultra');

-- Update profiles table to add subscription info
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS subscription_tier subscription_tier DEFAULT 'free',
ADD COLUMN IF NOT EXISTS weekly_generations_used integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS weekly_reset_date timestamp with time zone DEFAULT now(),
ADD COLUMN IF NOT EXISTS notification_time time DEFAULT '08:00:00';

-- Create function to reset weekly generation counts
CREATE OR REPLACE FUNCTION reset_weekly_generations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET weekly_generations_used = 0,
      weekly_reset_date = now()
  WHERE weekly_reset_date < now() - interval '7 days';
END;
$$;

-- Create trends aggregation table
CREATE TABLE IF NOT EXISTS dream_trends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL DEFAULT CURRENT_DATE,
  country text,
  tag text NOT NULL,
  count integer DEFAULT 1,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE(date, country, tag)
);

ALTER TABLE dream_trends ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Trends are viewable by everyone"
ON dream_trends FOR SELECT
USING (true);

CREATE POLICY "System can insert trends"
ON dream_trends FOR INSERT
WITH CHECK (true);
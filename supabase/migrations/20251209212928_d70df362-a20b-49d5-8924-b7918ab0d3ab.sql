-- Add subscription_end_date to track when current access expires
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS subscription_end_date timestamp with time zone;

-- Add scheduled_tier for handling downgrades (what tier to switch to after current period)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS scheduled_tier text;
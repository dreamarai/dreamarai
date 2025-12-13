-- Add monthly coach analyses tracking to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS monthly_coach_analyses_used integer DEFAULT 0;
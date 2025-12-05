-- Migrate from weekly to monthly limits and add new tier tracking fields

-- Rename weekly columns to monthly
ALTER TABLE public.profiles 
  RENAME COLUMN weekly_generations_used TO monthly_generations_used;

ALTER TABLE public.profiles 
  RENAME COLUMN weekly_reset_date TO monthly_reset_date;

-- Add new fields for the updated subscription model
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS monthly_face_insertions_used integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monthly_videos_used integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS has_ads boolean DEFAULT true;

-- Update the reset function to be monthly
CREATE OR REPLACE FUNCTION public.reset_monthly_generations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE profiles
  SET monthly_generations_used = 0,
      monthly_face_insertions_used = 0,
      monthly_videos_used = 0,
      monthly_reset_date = now()
  WHERE monthly_reset_date < now() - interval '1 month';
END;
$$;

-- Drop the old weekly function
DROP FUNCTION IF EXISTS public.reset_weekly_generations();
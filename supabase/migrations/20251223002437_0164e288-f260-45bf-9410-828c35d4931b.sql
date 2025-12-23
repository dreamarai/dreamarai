-- Add columns to track share bonus for free tier users
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS monthly_share_bonus_images integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS monthly_shares_count integer DEFAULT 0;

-- Update the reset_monthly_generations function to also reset share bonuses
CREATE OR REPLACE FUNCTION public.reset_monthly_generations()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Reset monthly counters for all users who haven't been reset in over a month
  UPDATE profiles
  SET monthly_generations_used = 0,
      monthly_face_insertions_used = 0,
      monthly_videos_used = 0,
      monthly_coach_analyses_used = 0,
      monthly_share_bonus_images = 0,
      monthly_shares_count = 0,
      -- Reset free_videos_remaining to 3 for Ultra users
      free_videos_remaining = CASE 
        WHEN subscription_tier = 'ultra' THEN 3 
        ELSE free_videos_remaining 
      END,
      monthly_reset_date = now()
  WHERE monthly_reset_date < now() - interval '1 month';
END;
$function$;

-- Create a table to track individual shares for audit/analytics
CREATE TABLE IF NOT EXISTS public.dream_shares (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  dream_id uuid REFERENCES public.dreams(id) ON DELETE CASCADE,
  platform text NOT NULL,
  shared_at timestamp with time zone NOT NULL DEFAULT now(),
  bonus_awarded boolean NOT NULL DEFAULT false,
  bonus_images_awarded integer DEFAULT 0
);

-- Enable RLS
ALTER TABLE public.dream_shares ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can insert their own shares"
ON public.dream_shares
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own shares"
ON public.dream_shares
FOR SELECT
USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_dream_shares_user_month 
ON public.dream_shares (user_id, shared_at);
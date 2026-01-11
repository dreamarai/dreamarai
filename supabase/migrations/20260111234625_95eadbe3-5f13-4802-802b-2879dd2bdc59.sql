-- Fix reset_monthly_generations to set Ultra free videos to 2 (matching pricing.ts)
CREATE OR REPLACE FUNCTION public.reset_monthly_generations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Reset monthly counters for all users who haven't been reset in over a month
  UPDATE profiles
  SET monthly_generations_used = 0,
      monthly_face_insertions_used = 0,
      monthly_videos_used = 0,
      monthly_coach_analyses_used = 0,
      monthly_share_bonus_images = 0,
      monthly_shares_count = 0,
      -- Reset free_videos_remaining to 2 for Ultra users (matching pricing.ts)
      free_videos_remaining = CASE 
        WHEN subscription_tier = 'ultra' THEN 2 
        ELSE free_videos_remaining 
      END,
      monthly_reset_date = now()
  WHERE monthly_reset_date < now() - interval '1 month';
END;
$$;
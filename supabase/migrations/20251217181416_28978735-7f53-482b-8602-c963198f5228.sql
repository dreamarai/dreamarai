-- Update the reset_monthly_generations function to also reset free_videos_remaining for Ultra users
CREATE OR REPLACE FUNCTION public.reset_monthly_generations()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Reset monthly counters for all users who haven't been reset in over a month
  UPDATE profiles
  SET monthly_generations_used = 0,
      monthly_face_insertions_used = 0,
      monthly_videos_used = 0,
      monthly_coach_analyses_used = 0,
      -- Reset free_videos_remaining to 3 for Ultra users
      free_videos_remaining = CASE 
        WHEN subscription_tier = 'ultra' THEN 3 
        ELSE free_videos_remaining 
      END,
      monthly_reset_date = now()
  WHERE monthly_reset_date < now() - interval '1 month';
END;
$$;
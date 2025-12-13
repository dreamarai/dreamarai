-- Update monthly reset function to also reset Dream Coach usage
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
      monthly_coach_analyses_used = 0,
      monthly_reset_date = now()
  WHERE monthly_reset_date < now() - interval '1 month';
END;
$$;
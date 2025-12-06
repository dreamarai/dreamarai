-- Add streak tracking fields to profiles table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS dream_streak_count integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_dream_date date DEFAULT NULL,
ADD COLUMN IF NOT EXISTS streak_face_insertions integer DEFAULT 0;

-- Create function to update streak on dream creation
CREATE OR REPLACE FUNCTION public.update_dream_streak()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_streak integer;
  last_date date;
  current_tier text;
  today date := CURRENT_DATE;
BEGIN
  -- Get current profile data
  SELECT dream_streak_count, last_dream_date, subscription_tier
  INTO current_streak, last_date, current_tier
  FROM profiles
  WHERE id = NEW.user_id;

  -- Only track streaks for free users
  IF current_tier != 'free' THEN
    RETURN NEW;
  END IF;

  -- If already logged a dream today, skip
  IF last_date = today THEN
    RETURN NEW;
  END IF;

  -- Check if streak continues (yesterday) or resets
  IF last_date = today - 1 THEN
    -- Streak continues
    current_streak := current_streak + 1;
    
    -- After 5 days, each additional day earns a free face insertion
    IF current_streak >= 5 THEN
      UPDATE profiles
      SET dream_streak_count = current_streak,
          last_dream_date = today,
          streak_face_insertions = streak_face_insertions + 1
      WHERE id = NEW.user_id;
    ELSE
      UPDATE profiles
      SET dream_streak_count = current_streak,
          last_dream_date = today
      WHERE id = NEW.user_id;
    END IF;
  ELSE
    -- Streak resets (first day or missed a day)
    UPDATE profiles
    SET dream_streak_count = 1,
        last_dream_date = today
    WHERE id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger on dreams table
DROP TRIGGER IF EXISTS on_dream_created_update_streak ON dreams;
CREATE TRIGGER on_dream_created_update_streak
  AFTER INSERT ON dreams
  FOR EACH ROW
  EXECUTE FUNCTION public.update_dream_streak();
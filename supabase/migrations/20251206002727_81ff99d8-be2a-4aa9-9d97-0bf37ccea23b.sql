-- Update the streak function to give 1 free face per day (not accumulate)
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
    
    -- After 5 days, each day gives 1 free face insertion (resets daily, doesn't accumulate)
    IF current_streak >= 5 THEN
      UPDATE profiles
      SET dream_streak_count = current_streak,
          last_dream_date = today,
          streak_face_insertions = 1  -- Always 1, not accumulating
      WHERE id = NEW.user_id;
    ELSE
      UPDATE profiles
      SET dream_streak_count = current_streak,
          last_dream_date = today,
          streak_face_insertions = 0  -- Not yet at 5 days
      WHERE id = NEW.user_id;
    END IF;
  ELSE
    -- Streak resets (first day or missed a day)
    -- Keep any unused face insertions but reset streak
    UPDATE profiles
    SET dream_streak_count = 1,
        last_dream_date = today,
        streak_face_insertions = 0  -- Reset free faces on streak break
    WHERE id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$;
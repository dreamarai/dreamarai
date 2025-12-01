-- Add video feature unlock field to profiles table (consumable)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS video_feature_unlocked BOOLEAN DEFAULT false;
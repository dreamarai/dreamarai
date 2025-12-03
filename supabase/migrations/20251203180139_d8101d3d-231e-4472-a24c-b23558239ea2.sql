-- Add column to track free video attempts (3 free videos per user)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS free_videos_remaining integer DEFAULT 3;

-- Update existing users to have 3 free videos
UPDATE public.profiles SET free_videos_remaining = 3 WHERE free_videos_remaining IS NULL;
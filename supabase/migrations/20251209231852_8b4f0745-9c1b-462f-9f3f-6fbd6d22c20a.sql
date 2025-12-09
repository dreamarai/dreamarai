-- Add columns for daily face insertion tracking (for Premium users)
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS daily_face_insertions_used integer DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_face_insertion_date date DEFAULT NULL;
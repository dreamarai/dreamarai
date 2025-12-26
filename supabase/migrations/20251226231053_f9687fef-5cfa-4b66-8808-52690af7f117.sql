-- Add hair_color and hair_length columns to profiles for lite personalization
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS hair_color text,
ADD COLUMN IF NOT EXISTS hair_length text;
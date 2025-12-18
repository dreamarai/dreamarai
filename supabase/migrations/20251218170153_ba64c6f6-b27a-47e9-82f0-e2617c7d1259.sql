-- Add face pack expiry tracking to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS face_pack_expires_at timestamp with time zone DEFAULT NULL;
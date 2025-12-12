-- Add extra_images column to profiles for purchased image packs
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS extra_images integer DEFAULT 0;

-- Add comment for clarity
COMMENT ON COLUMN public.profiles.extra_images IS 'Extra images purchased via bolt-on packs, added to monthly allowance';
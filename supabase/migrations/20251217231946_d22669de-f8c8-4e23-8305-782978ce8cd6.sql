-- Backfill has_face field for existing dreams
-- Set to false for all dreams where has_face is currently NULL
-- (We cannot reliably detect face insertions from image URLs)
UPDATE public.dreams
SET has_face = false
WHERE has_face IS NULL;
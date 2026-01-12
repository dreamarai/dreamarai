-- Fix #1: Make face-images bucket private and add RLS policies
UPDATE storage.buckets SET public = false WHERE id = 'face-images';

-- Add RLS policies for face-images bucket
CREATE POLICY "Users can view own faces"
ON storage.objects FOR SELECT
USING (bucket_id = 'face-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can upload own faces"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'face-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can delete own faces"
ON storage.objects FOR DELETE
USING (bucket_id = 'face-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users can update own faces"
ON storage.objects FOR UPDATE
USING (bucket_id = 'face-images' AND (storage.foldername(name))[1] = auth.uid()::text);
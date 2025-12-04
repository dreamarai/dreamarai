-- Create storage bucket for dream videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('dream-videos', 'dream-videos', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload videos
CREATE POLICY "Users can upload their own videos"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'dream-videos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Allow public read access to videos
CREATE POLICY "Anyone can view videos"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'dream-videos');

-- Allow users to delete their own videos
CREATE POLICY "Users can delete their own videos"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'dream-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
-- Create storage bucket for dream images
INSERT INTO storage.buckets (id, name, public) 
VALUES ('dream-images', 'dream-images', true)
ON CONFLICT (id) DO NOTHING;

-- Create policy for public read access
CREATE POLICY "Dream images are publicly accessible" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'dream-images');

-- Create policy for authenticated users to upload
CREATE POLICY "Authenticated users can upload dream images" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'dream-images' AND auth.role() = 'authenticated');

-- Create policy for users to delete their own images
CREATE POLICY "Users can delete dream images" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'dream-images');
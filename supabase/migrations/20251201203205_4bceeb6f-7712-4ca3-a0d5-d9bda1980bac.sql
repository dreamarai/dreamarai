-- Create user_faces table to store face metadata
CREATE TABLE IF NOT EXISTS public.user_faces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  face_image_url TEXT NOT NULL,
  face_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_faces ENABLE ROW LEVEL SECURITY;

-- Policies for user_faces
CREATE POLICY "Users can view their own faces"
  ON public.user_faces
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own faces"
  ON public.user_faces
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own faces"
  ON public.user_faces
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own faces"
  ON public.user_faces
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create storage bucket for face images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'face-images',
  'face-images',
  true,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for face images
CREATE POLICY "Users can view their own face images"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'face-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can upload their own face images"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'face-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their own face images"
  ON storage.objects
  FOR UPDATE
  USING (bucket_id = 'face-images' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own face images"
  ON storage.objects
  FOR DELETE
  USING (bucket_id = 'face-images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Add face_unlocked column to profiles for IAP tracking
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS face_feature_unlocked BOOLEAN DEFAULT false;

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_user_faces_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_faces_updated_at
  BEFORE UPDATE ON public.user_faces
  FOR EACH ROW
  EXECUTE FUNCTION public.update_user_faces_updated_at();
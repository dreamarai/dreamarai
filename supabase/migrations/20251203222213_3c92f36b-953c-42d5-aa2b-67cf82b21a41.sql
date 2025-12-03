-- Add country field to dreams table for location tracking
ALTER TABLE public.dreams ADD COLUMN IF NOT EXISTS country TEXT;

-- Create dream_likes table for the feed interactions
CREATE TABLE IF NOT EXISTS public.dream_likes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dream_id UUID NOT NULL REFERENCES public.dreams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(dream_id, user_id)
);

-- Enable RLS on dream_likes
ALTER TABLE public.dream_likes ENABLE ROW LEVEL SECURITY;

-- RLS policies for dream_likes
CREATE POLICY "Users can view all likes on public dreams"
ON public.dream_likes FOR SELECT
USING (EXISTS (SELECT 1 FROM public.dreams WHERE dreams.id = dream_likes.dream_id AND dreams.is_public = true));

CREATE POLICY "Users can like public dreams"
ON public.dream_likes FOR INSERT
WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.dreams WHERE dreams.id = dream_likes.dream_id AND dreams.is_public = true));

CREATE POLICY "Users can unlike their own likes"
ON public.dream_likes FOR DELETE
USING (auth.uid() = user_id);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_dreams_country ON public.dreams(country);
CREATE INDEX IF NOT EXISTS idx_dreams_is_public ON public.dreams(is_public);
CREATE INDEX IF NOT EXISTS idx_dream_likes_dream_id ON public.dream_likes(dream_id);

-- Enable realtime for dream_likes
ALTER PUBLICATION supabase_realtime ADD TABLE public.dream_likes;
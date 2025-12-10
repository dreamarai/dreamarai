-- Create weekly_recaps table for DreamFlix weekly videos
CREATE TABLE public.weekly_recaps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  video_url TEXT,
  audio_url TEXT,
  narrative TEXT,
  dream_ids UUID[] NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  week_start DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.weekly_recaps ENABLE ROW LEVEL SECURITY;

-- Users can view their own recaps
CREATE POLICY "Users can view their own weekly recaps"
ON public.weekly_recaps
FOR SELECT
USING (auth.uid() = user_id);

-- Service role can insert/update (for edge function)
CREATE POLICY "Service role can manage weekly recaps"
ON public.weekly_recaps
FOR ALL
USING (true)
WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_weekly_recaps_updated_at
BEFORE UPDATE ON public.weekly_recaps
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Index for efficient lookups
CREATE INDEX idx_weekly_recaps_user_week ON public.weekly_recaps(user_id, week_start DESC);
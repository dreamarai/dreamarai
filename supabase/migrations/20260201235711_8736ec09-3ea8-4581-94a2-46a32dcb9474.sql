-- Create monthly_recaps table for DreamFlix monthly videos
-- This replaces weekly_recaps for more cost-effective recap generation

CREATE TABLE public.monthly_recaps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  video_url TEXT,
  audio_url TEXT,
  narrative TEXT,
  dream_ids UUID[] NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  month_start DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_month UNIQUE (user_id, month_start)
);

-- Enable Row Level Security
ALTER TABLE public.monthly_recaps ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own monthly recaps" 
ON public.monthly_recaps 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own monthly recaps" 
ON public.monthly_recaps 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own monthly recaps" 
ON public.monthly_recaps 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own monthly recaps" 
ON public.monthly_recaps 
FOR DELETE 
USING (auth.uid() = user_id);

-- Service role bypass for edge functions
CREATE POLICY "Service role can manage all monthly recaps"
ON public.monthly_recaps
FOR ALL
USING (true)
WITH CHECK (true);

-- Create trigger for automatic timestamp updates (uses existing function)
CREATE TRIGGER update_monthly_recaps_updated_at
BEFORE UPDATE ON public.monthly_recaps
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for monthly_recaps
ALTER PUBLICATION supabase_realtime ADD TABLE public.monthly_recaps;

-- Migrate existing completed weekly recaps to monthly (optional - keeps historical data)
-- We'll insert the most recent completed recap per month for each user
INSERT INTO public.monthly_recaps (user_id, video_url, audio_url, narrative, dream_ids, status, month_start, created_at)
SELECT DISTINCT ON (user_id, DATE_TRUNC('month', week_start))
  user_id,
  video_url,
  audio_url,
  narrative,
  dream_ids,
  status,
  DATE_TRUNC('month', week_start)::date as month_start,
  created_at
FROM public.weekly_recaps
WHERE status = 'completed'
ORDER BY user_id, DATE_TRUNC('month', week_start), created_at DESC;
-- Create table to track pending episode generation
CREATE TABLE public.pending_episodes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  dream_ids TEXT[] NOT NULL,
  arc_name TEXT,
  duration INTEGER NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'pending',
  video_url TEXT,
  audio_url TEXT,
  narrative TEXT,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pending_episodes ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own pending episodes" 
ON public.pending_episodes 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own pending episodes" 
ON public.pending_episodes 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending episodes" 
ON public.pending_episodes 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own pending episodes" 
ON public.pending_episodes 
FOR DELETE 
USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER update_pending_episodes_updated_at
BEFORE UPDATE ON public.pending_episodes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.pending_episodes;
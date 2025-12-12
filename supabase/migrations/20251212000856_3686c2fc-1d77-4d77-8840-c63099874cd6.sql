-- Create table for storing dream coach AI analyses
CREATE TABLE public.dream_coach_analyses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  dream_id UUID REFERENCES public.dreams(id) ON DELETE CASCADE,
  dream_meaning TEXT NOT NULL,
  dream_signals JSONB NOT NULL DEFAULT '[]'::jsonb,
  coach_guidance JSONB NOT NULL DEFAULT '[]'::jsonb,
  lucid_priming_cue TEXT,
  dreamflix_stitch JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.dream_coach_analyses ENABLE ROW LEVEL SECURITY;

-- Users can view their own analyses
CREATE POLICY "Users can view their own analyses"
ON public.dream_coach_analyses
FOR SELECT
USING (auth.uid() = user_id);

-- Users can create their own analyses
CREATE POLICY "Users can create their own analyses"
ON public.dream_coach_analyses
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can delete their own analyses
CREATE POLICY "Users can delete their own analyses"
ON public.dream_coach_analyses
FOR DELETE
USING (auth.uid() = user_id);

-- Index for faster lookups
CREATE INDEX idx_dream_coach_analyses_user_id ON public.dream_coach_analyses(user_id);
CREATE INDEX idx_dream_coach_analyses_dream_id ON public.dream_coach_analyses(dream_id);

-- Trigger for updating updated_at
CREATE TRIGGER update_dream_coach_analyses_updated_at
BEFORE UPDATE ON public.dream_coach_analyses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
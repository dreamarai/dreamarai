-- Create table to track pending/background dream generations
CREATE TABLE public.pending_dreams (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  description TEXT NOT NULL,
  emotion TEXT,
  image_style TEXT DEFAULT 'animated',
  tags TEXT[] DEFAULT '{}',
  title TEXT,
  face_ids TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  dream_id UUID REFERENCES public.dreams(id),
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pending_dreams ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own pending dreams" 
ON public.pending_dreams 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own pending dreams" 
ON public.pending_dreams 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own pending dreams" 
ON public.pending_dreams 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own pending dreams" 
ON public.pending_dreams 
FOR DELETE 
USING (auth.uid() = user_id);

-- Enable realtime for status updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.pending_dreams;

-- Add trigger for updated_at
CREATE TRIGGER update_pending_dreams_updated_at
BEFORE UPDATE ON public.pending_dreams
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
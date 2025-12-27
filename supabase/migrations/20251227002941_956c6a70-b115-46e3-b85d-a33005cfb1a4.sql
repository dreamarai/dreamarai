-- Add research consent column (default true for opt-out approach - anonymized data)
ALTER TABLE public.profiles 
ADD COLUMN research_consent boolean DEFAULT true;
-- Add face_id column to dreams table to track which face was inserted
ALTER TABLE public.dreams 
ADD COLUMN face_id uuid REFERENCES public.user_faces(id) ON DELETE SET NULL;

-- Create index for efficient lookups
CREATE INDEX idx_dreams_face_id ON public.dreams(face_id) WHERE face_id IS NOT NULL;
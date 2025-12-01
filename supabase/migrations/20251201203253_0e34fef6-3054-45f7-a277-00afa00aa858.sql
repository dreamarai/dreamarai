-- Fix search_path security issue for update_user_faces_updated_at function
CREATE OR REPLACE FUNCTION public.update_user_faces_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;
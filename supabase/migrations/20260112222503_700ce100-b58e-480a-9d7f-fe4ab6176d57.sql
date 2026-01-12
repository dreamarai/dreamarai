
-- Completely lock down the anonymized_dream_insights view
-- Views can't have RLS, so we revoke all direct access and force usage through the security definer function

-- Revoke all access from the view for all roles
REVOKE ALL ON public.anonymized_dream_insights FROM PUBLIC;
REVOKE ALL ON public.anonymized_dream_insights FROM anon;
REVOKE ALL ON public.anonymized_dream_insights FROM authenticated;

-- The view will only be accessible through get_anonymized_dream_insights() function
-- which is a SECURITY DEFINER that checks auth.uid() AND research_consent

-- Grant execute on the function to authenticated users only
GRANT EXECUTE ON FUNCTION public.get_anonymized_dream_insights() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.get_anonymized_dream_insights() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_anonymized_dream_insights() FROM PUBLIC;

-- Revoke direct access to the anonymized_dream_insights view
-- Users should only access this data through the get_anonymized_dream_insights() function
-- which properly checks authentication and research consent

REVOKE ALL ON public.anonymized_dream_insights FROM anon;
REVOKE ALL ON public.anonymized_dream_insights FROM authenticated;

-- Grant access only to service_role (for admin/backend use)
GRANT SELECT ON public.anonymized_dream_insights TO service_role;
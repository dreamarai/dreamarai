-- Fix weekly_recaps: Remove overly permissive policy and keep only user-specific access
DROP POLICY IF EXISTS "Service role can manage weekly recaps" ON public.weekly_recaps;

-- Add proper policies for weekly_recaps (service role access is automatic, no need for RLS policy)
CREATE POLICY "Users can insert their own weekly recaps"
ON public.weekly_recaps
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own weekly recaps"
ON public.weekly_recaps
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own weekly recaps"
ON public.weekly_recaps
FOR DELETE
USING (auth.uid() = user_id);

-- Fix dream_likes: Require authentication to view likes
DROP POLICY IF EXISTS "Users can view all likes on public dreams" ON public.dream_likes;

CREATE POLICY "Authenticated users can view likes on public dreams"
ON public.dream_likes
FOR SELECT
USING (
  auth.uid() IS NOT NULL 
  AND EXISTS (
    SELECT 1 FROM dreams 
    WHERE dreams.id = dream_likes.dream_id 
    AND dreams.is_public = true
  )
);

-- Fix dreams: Require authentication to view public dreams (prevents mass harvesting)
DROP POLICY IF EXISTS "Users can view their own dreams" ON public.dreams;

CREATE POLICY "Users can view their own dreams"
ON public.dreams
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can view public dreams"
ON public.dreams
FOR SELECT
USING (auth.uid() IS NOT NULL AND is_public = true);

-- Fix dream_trends: Require service role for inserts (remove public insert)
DROP POLICY IF EXISTS "System can insert trends" ON public.dream_trends;

-- Note: Service role bypasses RLS automatically, so we don't need an explicit policy
-- The removal of the permissive policy is sufficient
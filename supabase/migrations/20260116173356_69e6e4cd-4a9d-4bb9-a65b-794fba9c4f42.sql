-- PROFILES TABLE: Add explicit authentication checks to all policies
-- Drop existing policies
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can only view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- Recreate with explicit authentication requirement
CREATE POLICY "Users can insert their own profile" 
ON public.profiles 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = id);

CREATE POLICY "Users can only view their own profile" 
ON public.profiles 
FOR SELECT 
TO authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
ON public.profiles 
FOR UPDATE 
TO authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = id);

-- USER_FACES TABLE: Add explicit authentication checks to all policies
-- Drop existing policies
DROP POLICY IF EXISTS "Users can delete their own faces" ON public.user_faces;
DROP POLICY IF EXISTS "Users can insert their own faces" ON public.user_faces;
DROP POLICY IF EXISTS "Users can update their own faces" ON public.user_faces;
DROP POLICY IF EXISTS "Users can view their own faces" ON public.user_faces;

-- Recreate with explicit authentication requirement (TO authenticated + auth.uid() IS NOT NULL)
CREATE POLICY "Users can view their own faces" 
ON public.user_faces 
FOR SELECT 
TO authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can insert their own faces" 
ON public.user_faces 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can update their own faces" 
ON public.user_faces 
FOR UPDATE 
TO authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);

CREATE POLICY "Users can delete their own faces" 
ON public.user_faces 
FOR DELETE 
TO authenticated
USING (auth.uid() IS NOT NULL AND auth.uid() = user_id);
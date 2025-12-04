-- Fix profiles table RLS: Remove public read access, restrict to owner only
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON profiles;

DROP POLICY IF EXISTS "Users can only view their own profile" ON profiles;
CREATE POLICY "Users can only view their own profile" 
ON profiles FOR SELECT 
USING (auth.uid() = id);

-- Make face-images bucket private
UPDATE storage.buckets 
SET public = false 
WHERE id = 'face-images';
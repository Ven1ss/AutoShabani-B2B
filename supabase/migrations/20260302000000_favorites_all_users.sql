-- Ensure favorites work for all authenticated users (not only admin).
-- Some migrations created the policy without WITH CHECK, which can block INSERT for non-admin in some setups.
-- This migration ensures any user can insert/update/delete their own favorites.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'favorites') THEN
    DROP POLICY IF EXISTS "Users can manage own favorites" ON public.favorites;
    CREATE POLICY "Users can manage own favorites"
      ON public.favorites FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;


-- 1) tenants: stop exposing contact_email to anonymous visitors
--    Keep public discovery of active tenants but only for non-sensitive columns.
REVOKE SELECT ON public.tenants FROM anon;
GRANT SELECT (id, slug, name, plan, status, metadata, created_at, updated_at) ON public.tenants TO anon;

-- 2) user_badges: require sign-in to see which user earned which badge
DROP POLICY IF EXISTS "user_badges public read" ON public.user_badges;
CREATE POLICY "user_badges authenticated read"
  ON public.user_badges
  FOR SELECT
  TO authenticated
  USING (true);
REVOKE SELECT ON public.user_badges FROM anon;

-- 3) user_reputation: require sign-in to see per-user reputation
DROP POLICY IF EXISTS "user_reputation public read" ON public.user_reputation;
CREATE POLICY "user_reputation authenticated read"
  ON public.user_reputation
  FOR SELECT
  TO authenticated
  USING (true);
REVOKE SELECT ON public.user_reputation FROM anon;

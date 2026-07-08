
-- Tighten tenants: expose only public columns via a view, restrict base table SELECT to members/admins
DROP POLICY IF EXISTS "Anyone views active tenants" ON public.tenants;

CREATE POLICY "Tenant members and admins view active tenants"
ON public.tenants
FOR SELECT
TO authenticated
USING (
  status = 'active' AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.user_id = auth.uid() AND wm.status = 'active'
    )
  )
);

-- Public directory view (only non-sensitive columns)
CREATE OR REPLACE VIEW public.tenants_public AS
SELECT id, name, slug, status, created_at
FROM public.tenants
WHERE status = 'active';

GRANT SELECT ON public.tenants_public TO anon, authenticated;

-- Restrict user_reputation to owner + admins
DROP POLICY IF EXISTS "user_reputation authenticated read" ON public.user_reputation;
CREATE POLICY "user_reputation owner or admin read"
ON public.user_reputation
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

-- Restrict user_badges to owner + admins
DROP POLICY IF EXISTS "user_badges authenticated read" ON public.user_badges;
CREATE POLICY "user_badges owner or admin read"
ON public.user_badges
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

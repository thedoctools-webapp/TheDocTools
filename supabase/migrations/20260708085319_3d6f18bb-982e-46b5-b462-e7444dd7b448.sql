DROP POLICY IF EXISTS "Anyone views themes" ON public.tenant_themes;

CREATE POLICY "Members view their tenant theme"
ON public.tenant_themes
FOR SELECT
TO authenticated
USING (
  public.is_workspace_member(tenant_id, auth.uid())
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'super_admin'::app_role)
);

REVOKE SELECT ON public.tenant_themes FROM anon;
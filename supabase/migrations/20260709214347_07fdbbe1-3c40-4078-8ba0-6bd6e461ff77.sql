CREATE OR REPLACE FUNCTION public.user_workspace_ids(_user_id uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT workspace_id
  FROM public.workspace_members
  WHERE user_id = _user_id AND status = 'active'
$$;

DROP POLICY IF EXISTS "Members can view workspace members" ON public.workspace_members;
CREATE POLICY "Members can view workspace members"
  ON public.workspace_members FOR SELECT
  USING (workspace_id IN (SELECT public.user_workspace_ids(auth.uid())));

DROP POLICY IF EXISTS "Tenant members and admins view active tenants" ON public.tenants;
CREATE POLICY "Tenant members and admins view active tenants"
  ON public.tenants FOR SELECT
  USING (
    status = 'active'
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
      OR EXISTS (SELECT 1 FROM public.user_workspace_ids(auth.uid()))
    )
  );

-- Fix 1: tenants — restrict SELECT to admins only (no cross-tenant leakage)
DROP POLICY IF EXISTS "Tenant members and admins view active tenants" ON public.tenants;
CREATE POLICY "Admins view active tenants"
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    status = 'active'
    AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  );

-- Fix 2: workspace_members invite enumeration — remove blanket SELECT policy;
-- provide a SECURITY DEFINER RPC that requires the exact invite token.
DROP POLICY IF EXISTS "Anyone with token can view invite" ON public.workspace_members;

CREATE OR REPLACE FUNCTION public.get_workspace_invite(_token text)
RETURNS TABLE (
  id uuid,
  workspace_id uuid,
  invited_email text,
  role text,
  status text,
  invite_expires_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT wm.id, wm.workspace_id, wm.invited_email, wm.role, wm.status, wm.invite_expires_at
  FROM public.workspace_members wm
  WHERE wm.invite_token = _token
    AND wm.status = 'pending'
    AND wm.invite_expires_at > now()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_workspace_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_workspace_invite(text) TO anon, authenticated;

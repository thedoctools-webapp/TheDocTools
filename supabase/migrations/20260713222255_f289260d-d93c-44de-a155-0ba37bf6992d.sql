
-- 1) Security-definer wrapper so RLS can call authz_has_permission cheaply.
CREATE OR REPLACE FUNCTION public.authz_current_can(
  _perm text,
  _resource jsonb DEFAULT '{}'::jsonb
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    public.authz_has_permission(
      _user := auth.uid(),
      _perm := _perm,
      _resource := _resource,
      _ctx := '{}'::jsonb
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.authz_current_can(text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.authz_current_can(text, jsonb) TO authenticated, service_role;

-- 2) Defense-in-depth: orgs.view.all can see any organization row.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'orgs'
      AND policyname = 'authz_view_all_orgs'
  ) THEN
    EXECUTE $p$
      CREATE POLICY "authz_view_all_orgs" ON public.orgs
      FOR SELECT TO authenticated
      USING (public.authz_current_can('orgs.view.all', jsonb_build_object('org_id', id)))
    $p$;
  END IF;
END$$;

-- 3) Seed the two catalog permissions used by REST v1 enforcement.
INSERT INTO public.authz_permissions (key, resource, action, description, is_dangerous, category)
VALUES
  ('orgs.view.all', 'org', 'view.all', 'View every organization on the platform.', true, 'organization'),
  ('workspaces.view.all', 'workspace', 'view.all', 'View every workspace on the platform.', true, 'workspace')
ON CONFLICT (key) DO NOTHING;

-- Require a verified second factor for every privileged browser session.
-- Ordinary user/subscriber roles and service-side scheduled work stay unchanged.

CREATE OR REPLACE FUNCTION public.can_inspect_user(_target uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(_target = auth.uid(), false)
      OR coalesce(auth.role(), 'service_role') NOT IN ('authenticated', 'anon')
      OR (
        public.session_is_aal2()
        AND EXISTS (
          SELECT 1 FROM public.user_roles ur
          WHERE ur.user_id = auth.uid()
            AND ur.role IN ('admin'::public.app_role, 'super_admin'::public.app_role)
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid() AND p.suspended_at IS NOT NULL
        )
      );
$$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.can_inspect_user(_user_id)
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = _role
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = _user_id AND suspended_at IS NOT NULL
    )
    AND (
      _role NOT IN (
        'admin'::public.app_role,
        'super_admin'::public.app_role,
        'moderator'::public.app_role,
        'manager'::public.app_role,
        'editor'::public.app_role,
        'author'::public.app_role,
        'support'::public.app_role,
        'developer'::public.app_role,
        'billing_manager'::public.app_role,
        'marketing_manager'::public.app_role,
        'ai_manager'::public.app_role,
        'content_editor'::public.app_role,
        'seo_specialist'::public.app_role,
        'growth_marketing'::public.app_role,
        'developer_partner'::public.app_role
      )
      OR public.session_is_aal2()
    );
$$;

CREATE OR REPLACE FUNCTION public.cs_is_agent(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.session_is_aal2()
    AND public.can_inspect_user(_user_id)
    AND (
      EXISTS (SELECT 1 FROM public.cs_agents a WHERE a.user_id = _user_id AND a.is_active)
      OR public.has_role(_user_id, 'admin')
      OR public.has_role(_user_id, 'super_admin')
      OR public.has_role(_user_id, 'support')
      OR public.has_role(_user_id, 'moderator')
    );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(_user uuid, _org uuid, _role org_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.can_inspect_org_user(_user, _org)
    AND (_role NOT IN ('owner'::public.org_role, 'admin'::public.org_role) OR public.session_is_aal2())
    AND EXISTS (
      SELECT 1 FROM public.org_memberships
      WHERE user_id = _user AND org_id = _org AND role = _role AND accepted_at IS NOT NULL
    );
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user uuid, _org uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.session_is_aal2()
    AND public.can_inspect_org_user(_user, _org)
    AND EXISTS (
      SELECT 1 FROM public.org_memberships
      WHERE user_id = _user AND org_id = _org
        AND role IN ('owner'::public.org_role, 'admin'::public.org_role)
    );
$$;

CREATE OR REPLACE FUNCTION public.wh_is_org_admin(_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.session_is_aal2() AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'super_admin')
    OR (
      _org IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.org_memberships m
        WHERE m.org_id = _org AND m.user_id = auth.uid() AND m.role IN ('owner', 'admin')
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.workspace_manager_role(_workspace_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.workspace_members
  WHERE public.session_is_aal2()
    AND workspace_id = _workspace_id
    AND user_id = auth.uid()
    AND status = 'active'
    AND role IN ('owner', 'admin')
  LIMIT 1;
$$;

DROP POLICY "authz_view_all_orgs" ON public.orgs;
CREATE POLICY "authz_view_all_orgs"
ON public.orgs FOR SELECT TO authenticated
USING (
  public.session_is_aal2()
  AND public.authz_current_can('orgs.view.all'::text, jsonb_build_object('org_id', id))
);

DROP POLICY "Workspace admins install published listings" ON public.listing_installs;
CREATE POLICY "Workspace admins install published listings"
ON public.listing_installs FOR INSERT TO authenticated
WITH CHECK (
  installed_by = auth.uid()
  AND installed_at >= now() - interval '00:05:00'
  AND installed_at <= now() + interval '00:01:00'
  AND public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = listing_installs.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
  AND EXISTS (
    SELECT 1 FROM public.marketplace_listings ml
    WHERE ml.id = listing_installs.listing_id AND ml.status = 'published'
  )
);

DROP POLICY "Workspace admins uninstall" ON public.listing_installs;
CREATE POLICY "Workspace admins uninstall"
ON public.listing_installs FOR DELETE TO authenticated
USING (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = listing_installs.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
);

DROP POLICY "Owners manage sso" ON public.sso_configurations;
CREATE POLICY "Owners manage sso"
ON public.sso_configurations FOR ALL TO authenticated
USING (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = sso_configurations.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
)
WITH CHECK (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = sso_configurations.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
);

DROP POLICY "Owners view deliveries" ON public.webhook_deliveries;
CREATE POLICY "Owners view deliveries"
ON public.webhook_deliveries FOR SELECT TO authenticated
USING (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1
    FROM public.webhooks w
    JOIN public.workspace_members wm ON wm.workspace_id = w.workspace_id
    WHERE w.id = webhook_deliveries.webhook_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
);

DROP POLICY "Owners manage webhooks" ON public.webhooks;
CREATE POLICY "Owners manage webhooks"
ON public.webhooks FOR ALL TO authenticated
USING (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = webhooks.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
)
WITH CHECK (
  public.session_is_aal2()
  AND EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.workspace_id = webhooks.workspace_id
      AND wm.user_id = auth.uid()
      AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
      AND wm.status = 'active'::text
  )
);

-- Fail the whole migration if any central access invariant is not true.
DO $$
DECLARE
  _admin uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'::uuid;
  _workspace uuid := '1ddf7d36-1c74-4494-aeeb-45baba6c4067'::uuid;
  _regular uuid;
BEGIN
  SELECT user_id INTO _regular
  FROM public.user_roles
  WHERE role = 'user'::public.app_role
  LIMIT 1;

  PERFORM set_config('request.jwt.claim.sub', _admin::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', _admin, 'role', 'authenticated', 'aal', 'aal1')::text,
    true
  );

  IF public.has_role(_admin, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'AAL1 administrator role check must be refused';
  END IF;
  IF public.workspace_manager_role(_workspace) IS NOT NULL THEN
    RAISE EXCEPTION 'AAL1 workspace administrator check must be refused';
  END IF;

  IF _regular IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', _regular::text, true);
    PERFORM set_config(
      'request.jwt.claims',
      jsonb_build_object('sub', _regular, 'role', 'authenticated', 'aal', 'aal1')::text,
      true
    );
    IF NOT public.has_role(_regular, 'user'::public.app_role) THEN
      RAISE EXCEPTION 'Ordinary AAL1 user role must remain available';
    END IF;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', _admin::text, true);
  PERFORM set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', _admin, 'role', 'authenticated', 'aal', 'aal2')::text,
    true
  );
  IF NOT public.has_role(_admin, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'AAL2 administrator role check must remain available';
  END IF;
  IF public.workspace_manager_role(_workspace) IS DISTINCT FROM 'owner'::text THEN
    RAISE EXCEPTION 'AAL2 workspace administrator check must remain available';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  PERFORM set_config('request.jwt.claims', '', true);
  IF NOT public.has_role(_admin, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Service-side role checks must remain available';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname IN (
        'authz_view_all_orgs',
        'Workspace admins install published listings',
        'Workspace admins uninstall',
        'Owners manage sso',
        'Owners view deliveries',
        'Owners manage webhooks'
      )
      AND concat_ws(' ', qual, with_check) NOT ILIKE '%session_is_aal2%'
  ) THEN
    RAISE EXCEPTION 'An administrative policy is missing its AAL2 guard';
  END IF;
END;
$$;

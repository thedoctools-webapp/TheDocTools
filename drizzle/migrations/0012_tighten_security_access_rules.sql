DROP POLICY IF EXISTS "Signed-in users read the role matrix" ON public.role_permissions;
CREATE POLICY "Users read permissions for their own roles" ON public.role_permissions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.role::text = role_permissions.role
    )
  );

DROP POLICY IF EXISTS "oncall_rot_read" ON public.oncall_rotations;
CREATE POLICY "oncall_rot_read" ON public.oncall_rotations
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "tool_usage_stats public read" ON public.tool_usage_stats;
REVOKE SELECT ON public.tool_usage_stats FROM anon;
GRANT SELECT ON public.tool_usage_stats TO authenticated;
CREATE POLICY "tool_usage_stats authorized analytics read" ON public.tool_usage_stats
  FOR SELECT TO authenticated
  USING (
    public.has_permission(auth.uid(), 'analytics.view')
    OR public.has_permission(auth.uid(), 'growth.view')
    OR public.has_permission(auth.uid(), 'users.manage')
  );

DROP POLICY IF EXISTS "tool_ai_read_auth" ON public.tool_ai_configs;
CREATE POLICY "tool_ai_read_auth" ON public.tool_ai_configs
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'ai.manage'));

DROP POLICY IF EXISTS "rev share read all auth" ON public.revenue_share_config;
CREATE POLICY "rev share read all auth" ON public.revenue_share_config
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "tool_flags_read_auth" ON public.tool_feature_flags;
CREATE POLICY "tool_flags_read_auth" ON public.tool_feature_flags
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'flags.manage'));

DROP POLICY IF EXISTS "Authenticated can view environments" ON public.app_environments;
CREATE POLICY "Authorized admins can view environments" ON public.app_environments
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "authz_permissions readable" ON public.authz_permissions;
CREATE POLICY "authz_permissions readable" ON public.authz_permissions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "ai_prompt_versions read" ON public.ai_prompt_versions;
CREATE POLICY "ai_prompt_versions read" ON public.ai_prompt_versions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "authz_conflicts read" ON public.authz_role_conflicts;
CREATE POLICY "authz_conflicts read" ON public.authz_role_conflicts
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

DROP POLICY IF EXISTS "media authenticated read" ON storage.objects;
CREATE POLICY "media staff read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      public.has_role(auth.uid(), 'moderator'::public.app_role)
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
  );

DROP POLICY IF EXISTS "Users read active agents" ON public.ai_agents;
CREATE POLICY "Users read accessible active agents" ON public.ai_agents
  FOR SELECT TO authenticated
  USING (
    is_active = true
    AND (
      tenant_id IS NULL
      OR created_by = auth.uid()
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
  );

DROP POLICY IF EXISTS "approvals_admin_all" ON public.ai_agent_approvals;
CREATE POLICY "Admins manage agent approvals" ON public.ai_agent_approvals
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role));
CREATE POLICY "Users read their agent approval requests" ON public.ai_agent_approvals
  FOR SELECT TO authenticated
  USING (requested_by = auth.uid());

DROP POLICY IF EXISTS "Workspace admins install" ON public.listing_installs;
CREATE POLICY "Workspace admins install published listings" ON public.listing_installs
  FOR INSERT TO authenticated
  WITH CHECK (
    installed_by = auth.uid()
    AND installed_at >= now() - interval '5 minutes'
    AND installed_at <= now() + interval '1 minute'
    AND EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = listing_installs.workspace_id
        AND wm.user_id = auth.uid()
        AND wm.role = ANY (ARRAY['owner'::text, 'admin'::text])
        AND wm.status = 'active'
    )
    AND EXISTS (
      SELECT 1 FROM public.marketplace_listings ml
      WHERE ml.id = listing_installs.listing_id
        AND ml.status = 'published'
    )
  );
CREATE UNIQUE INDEX IF NOT EXISTS listing_installs_listing_workspace_uidx
  ON public.listing_installs (listing_id, workspace_id);

CREATE OR REPLACE FUNCTION public.authz_assign_role(
  _principal uuid,
  _role_id uuid,
  _scope_type public.authz_scope_type DEFAULT 'global'::public.authz_scope_type,
  _scope_id uuid DEFAULT NULL::uuid,
  _org_id uuid DEFAULT NULL::uuid,
  _valid_until timestamp with time zone DEFAULT NULL::timestamp with time zone,
  _justification text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _binding_id uuid;
  _actor uuid := auth.uid();
  _platform_admin boolean;
  _role_scope public.authz_scope_type;
  _role_org uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  _platform_admin := public.has_role(_actor, 'admin'::public.app_role)
    OR public.has_role(_actor, 'super_admin'::public.app_role);

  SELECT r.scope_type, r.org_id
  INTO _role_scope, _role_org
  FROM public.authz_roles r
  WHERE r.id = _role_id AND r.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'role not found';
  END IF;

  IF NOT _platform_admin AND (
    _org_id IS NULL
    OR _scope_type <> 'org'::public.authz_scope_type
    OR _scope_id IS DISTINCT FROM _org_id
    OR _role_scope <> 'org'::public.authz_scope_type
    OR (_role_org IS NOT NULL AND _role_org IS DISTINCT FROM _org_id)
    OR NOT public.has_org_role(_actor, _org_id, 'admin')
  ) THEN
    RAISE EXCEPTION 'forbidden: organization admins may assign only organization-scoped roles';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.authz_role_conflicts c
    JOIN public.authz_role_bindings b ON b.role_id IN (c.role_a_id, c.role_b_id)
    WHERE b.principal_id = _principal AND b.revoked_at IS NULL
      AND (b.valid_until IS NULL OR b.valid_until > now())
      AND (c.role_a_id = _role_id OR c.role_b_id = _role_id)
  ) THEN
    RAISE EXCEPTION 'separation of duties: conflicting role assignment';
  END IF;

  INSERT INTO public.authz_role_bindings
    (principal_id, role_id, scope_type, scope_id, org_id, valid_until, assigned_by, justification)
  VALUES (_principal, _role_id, _scope_type, _scope_id, _org_id, _valid_until, _actor, _justification)
  ON CONFLICT (principal_type, principal_id, role_id, scope_type, scope_id)
  DO UPDATE SET revoked_at = NULL, valid_until = EXCLUDED.valid_until,
                justification = COALESCE(EXCLUDED.justification, public.authz_role_bindings.justification),
                assigned_by = EXCLUDED.assigned_by, updated_at = now()
  RETURNING id INTO _binding_id;
  RETURN _binding_id;
END
$function$;

REVOKE ALL ON FUNCTION public.match_ai_knowledge(uuid, vector, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_ai_knowledge(uuid, vector, integer) TO service_role;
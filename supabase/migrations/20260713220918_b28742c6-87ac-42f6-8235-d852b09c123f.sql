
-- Enums
DO $$ BEGIN CREATE TYPE public.authz_effect AS ENUM ('allow','deny'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.authz_scope_type AS ENUM ('global','org','workspace','team','department','resource'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.authz_principal_type AS ENUM ('user','group','service_account'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.authz_classification AS ENUM ('public','internal','confidential','restricted','secret'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.authz_ownership_role AS ENUM ('owner','co_owner','editor','viewer','delegate'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.authz_break_glass_status AS ENUM ('requested','approved','active','expired','revoked','denied'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- authz_permissions
CREATE TABLE IF NOT EXISTS public.authz_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE, resource TEXT NOT NULL, action TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general', description TEXT,
  is_wildcard BOOLEAN NOT NULL DEFAULT false, is_dangerous BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_authz_permissions_resource ON public.authz_permissions(resource);
CREATE INDEX IF NOT EXISTS idx_authz_permissions_category ON public.authz_permissions(category);
GRANT SELECT ON public.authz_permissions TO authenticated, anon;
GRANT ALL ON public.authz_permissions TO service_role;
ALTER TABLE public.authz_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_permissions readable" ON public.authz_permissions;
CREATE POLICY "authz_permissions readable" ON public.authz_permissions FOR SELECT USING (true);
DROP POLICY IF EXISTS "authz_permissions admin write" ON public.authz_permissions;
CREATE POLICY "authz_permissions admin write" ON public.authz_permissions FOR ALL
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
DROP TRIGGER IF EXISTS trg_authz_permissions_updated ON public.authz_permissions;
CREATE TRIGGER trg_authz_permissions_updated BEFORE UPDATE ON public.authz_permissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_roles
CREATE TABLE IF NOT EXISTS public.authz_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL, name TEXT NOT NULL, description TEXT,
  scope_type public.authz_scope_type NOT NULL DEFAULT 'global',
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  parent_role_id UUID REFERENCES public.authz_roles(id) ON DELETE SET NULL,
  is_system BOOLEAN NOT NULL DEFAULT false, is_template BOOLEAN NOT NULL DEFAULT false,
  version INTEGER NOT NULL DEFAULT 1, metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id), updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (org_id, key)
);
CREATE INDEX IF NOT EXISTS idx_authz_roles_org ON public.authz_roles(org_id);
CREATE INDEX IF NOT EXISTS idx_authz_roles_parent ON public.authz_roles(parent_role_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_roles TO authenticated;
GRANT ALL ON public.authz_roles TO service_role;
ALTER TABLE public.authz_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_roles read" ON public.authz_roles;
CREATE POLICY "authz_roles read" ON public.authz_roles FOR SELECT USING (
  public.has_role(auth.uid(),'admin') OR is_system = true
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_roles write" ON public.authz_roles;
CREATE POLICY "authz_roles write" ON public.authz_roles FOR ALL USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_roles_updated ON public.authz_roles;
CREATE TRIGGER trg_authz_roles_updated BEFORE UPDATE ON public.authz_roles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_role_permissions
CREATE TABLE IF NOT EXISTS public.authz_role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES public.authz_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.authz_permissions(id) ON DELETE CASCADE,
  condition JSONB, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role_id, permission_id)
);
CREATE INDEX IF NOT EXISTS idx_authz_rp_role ON public.authz_role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_authz_rp_perm ON public.authz_role_permissions(permission_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_role_permissions TO authenticated;
GRANT ALL ON public.authz_role_permissions TO service_role;
ALTER TABLE public.authz_role_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_rp read" ON public.authz_role_permissions;
CREATE POLICY "authz_rp read" ON public.authz_role_permissions FOR SELECT USING (
  public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.authz_roles r WHERE r.id = role_id
    AND (r.is_system OR (r.org_id IS NOT NULL AND public.has_org_role(auth.uid(), r.org_id, 'admin'))))
);
DROP POLICY IF EXISTS "authz_rp write" ON public.authz_role_permissions;
CREATE POLICY "authz_rp write" ON public.authz_role_permissions FOR ALL USING (
  public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.authz_roles r WHERE r.id = role_id
    AND r.org_id IS NOT NULL AND public.has_org_role(auth.uid(), r.org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.authz_roles r WHERE r.id = role_id
    AND r.org_id IS NOT NULL AND public.has_org_role(auth.uid(), r.org_id, 'admin'))
);

-- authz_role_bindings
CREATE TABLE IF NOT EXISTS public.authz_role_bindings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_type public.authz_principal_type NOT NULL DEFAULT 'user',
  principal_id UUID NOT NULL,
  role_id UUID NOT NULL REFERENCES public.authz_roles(id) ON DELETE CASCADE,
  scope_type public.authz_scope_type NOT NULL DEFAULT 'global',
  scope_id UUID, org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(), valid_until TIMESTAMPTZ,
  assigned_by UUID REFERENCES auth.users(id), justification TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ, revoked_by UUID REFERENCES auth.users(id),
  UNIQUE (principal_type, principal_id, role_id, scope_type, scope_id)
);
CREATE INDEX IF NOT EXISTS idx_authz_bindings_principal ON public.authz_role_bindings(principal_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_authz_bindings_role ON public.authz_role_bindings(role_id);
CREATE INDEX IF NOT EXISTS idx_authz_bindings_scope ON public.authz_role_bindings(scope_type, scope_id);
CREATE INDEX IF NOT EXISTS idx_authz_bindings_org ON public.authz_role_bindings(org_id);
CREATE INDEX IF NOT EXISTS idx_authz_bindings_active ON public.authz_role_bindings(principal_id, role_id, valid_until)
  WHERE revoked_at IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_role_bindings TO authenticated;
GRANT ALL ON public.authz_role_bindings TO service_role;
ALTER TABLE public.authz_role_bindings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_bindings read own or admin" ON public.authz_role_bindings;
CREATE POLICY "authz_bindings read own or admin" ON public.authz_role_bindings FOR SELECT USING (
  (principal_type='user' AND principal_id = auth.uid())
  OR public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_bindings admin write" ON public.authz_role_bindings;
CREATE POLICY "authz_bindings admin write" ON public.authz_role_bindings FOR ALL USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_bindings_updated ON public.authz_role_bindings;
CREATE TRIGGER trg_authz_bindings_updated BEFORE UPDATE ON public.authz_role_bindings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_policies
CREATE TABLE IF NOT EXISTS public.authz_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL, name TEXT NOT NULL, description TEXT,
  effect public.authz_effect NOT NULL DEFAULT 'allow',
  priority INTEGER NOT NULL DEFAULT 100,
  scope_type public.authz_scope_type NOT NULL DEFAULT 'global',
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  subject_match JSONB NOT NULL DEFAULT '{}'::jsonb,
  resource_match JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_match JSONB NOT NULL DEFAULT '{}'::jsonb,
  condition JSONB, enabled BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1,
  valid_from TIMESTAMPTZ, valid_until TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id), updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (org_id, key)
);
CREATE INDEX IF NOT EXISTS idx_authz_policies_enabled ON public.authz_policies(enabled) WHERE enabled;
CREATE INDEX IF NOT EXISTS idx_authz_policies_priority ON public.authz_policies(priority DESC);
CREATE INDEX IF NOT EXISTS idx_authz_policies_org ON public.authz_policies(org_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_policies TO authenticated;
GRANT ALL ON public.authz_policies TO service_role;
ALTER TABLE public.authz_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_policies read" ON public.authz_policies;
CREATE POLICY "authz_policies read" ON public.authz_policies FOR SELECT USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_policies write" ON public.authz_policies;
CREATE POLICY "authz_policies write" ON public.authz_policies FOR ALL USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_policies_updated ON public.authz_policies;
CREATE TRIGGER trg_authz_policies_updated BEFORE UPDATE ON public.authz_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_resource_attributes
CREATE TABLE IF NOT EXISTS public.authz_resource_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL, resource_id UUID NOT NULL,
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  owner_id UUID REFERENCES auth.users(id),
  classification public.authz_classification NOT NULL DEFAULT 'internal',
  visibility TEXT NOT NULL DEFAULT 'private',
  sensitivity INTEGER NOT NULL DEFAULT 0,
  tags TEXT[] NOT NULL DEFAULT '{}',
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (resource_type, resource_id)
);
CREATE INDEX IF NOT EXISTS idx_authz_ra_org ON public.authz_resource_attributes(org_id);
CREATE INDEX IF NOT EXISTS idx_authz_ra_owner ON public.authz_resource_attributes(owner_id);
CREATE INDEX IF NOT EXISTS idx_authz_ra_type ON public.authz_resource_attributes(resource_type);
CREATE INDEX IF NOT EXISTS idx_authz_ra_tags ON public.authz_resource_attributes USING GIN(tags);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_resource_attributes TO authenticated;
GRANT ALL ON public.authz_resource_attributes TO service_role;
ALTER TABLE public.authz_resource_attributes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_ra read" ON public.authz_resource_attributes;
CREATE POLICY "authz_ra read" ON public.authz_resource_attributes FOR SELECT USING (
  public.has_role(auth.uid(),'admin') OR owner_id = auth.uid()
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_ra write" ON public.authz_resource_attributes;
CREATE POLICY "authz_ra write" ON public.authz_resource_attributes FOR ALL USING (
  public.has_role(auth.uid(),'admin') OR owner_id = auth.uid()
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin') OR owner_id = auth.uid()
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_ra_updated ON public.authz_resource_attributes;
CREATE TRIGGER trg_authz_ra_updated BEFORE UPDATE ON public.authz_resource_attributes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_ownership_grants
CREATE TABLE IF NOT EXISTS public.authz_ownership_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type TEXT NOT NULL, resource_id UUID NOT NULL,
  principal_id UUID NOT NULL, role public.authz_ownership_role NOT NULL,
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES auth.users(id),
  valid_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (resource_type, resource_id, principal_id, role)
);
CREATE INDEX IF NOT EXISTS idx_authz_own_principal ON public.authz_ownership_grants(principal_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_authz_own_resource ON public.authz_ownership_grants(resource_type, resource_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.authz_ownership_grants TO authenticated;
GRANT ALL ON public.authz_ownership_grants TO service_role;
ALTER TABLE public.authz_ownership_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_own read" ON public.authz_ownership_grants;
CREATE POLICY "authz_own read" ON public.authz_ownership_grants FOR SELECT USING (
  principal_id = auth.uid() OR public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_own write" ON public.authz_ownership_grants;
CREATE POLICY "authz_own write" ON public.authz_ownership_grants FOR ALL USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_own_updated ON public.authz_ownership_grants;
CREATE TRIGGER trg_authz_own_updated BEFORE UPDATE ON public.authz_ownership_grants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_break_glass
CREATE TABLE IF NOT EXISTS public.authz_break_glass (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requestor_id UUID NOT NULL REFERENCES auth.users(id),
  approver_id UUID REFERENCES auth.users(id),
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  scope_type public.authz_scope_type NOT NULL DEFAULT 'global',
  scope_id UUID, permissions TEXT[] NOT NULL DEFAULT '{}',
  justification TEXT NOT NULL,
  status public.authz_break_glass_status NOT NULL DEFAULT 'requested',
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ, activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ, revoked_by UUID REFERENCES auth.users(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_authz_bg_requestor ON public.authz_break_glass(requestor_id);
CREATE INDEX IF NOT EXISTS idx_authz_bg_status ON public.authz_break_glass(status);
GRANT SELECT, INSERT, UPDATE ON public.authz_break_glass TO authenticated;
GRANT ALL ON public.authz_break_glass TO service_role;
ALTER TABLE public.authz_break_glass ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_bg read" ON public.authz_break_glass;
CREATE POLICY "authz_bg read" ON public.authz_break_glass FOR SELECT USING (
  requestor_id = auth.uid() OR approver_id = auth.uid()
  OR public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP POLICY IF EXISTS "authz_bg request" ON public.authz_break_glass;
CREATE POLICY "authz_bg request" ON public.authz_break_glass FOR INSERT
  WITH CHECK (requestor_id = auth.uid());
DROP POLICY IF EXISTS "authz_bg admin update" ON public.authz_break_glass;
CREATE POLICY "authz_bg admin update" ON public.authz_break_glass FOR UPDATE USING (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
) WITH CHECK (
  public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);
DROP TRIGGER IF EXISTS trg_authz_bg_updated ON public.authz_break_glass;
CREATE TRIGGER trg_authz_bg_updated BEFORE UPDATE ON public.authz_break_glass
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- authz_role_conflicts (SoD)
CREATE TABLE IF NOT EXISTS public.authz_role_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_a_id UUID NOT NULL REFERENCES public.authz_roles(id) ON DELETE CASCADE,
  role_b_id UUID NOT NULL REFERENCES public.authz_roles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role_a_id, role_b_id), CHECK (role_a_id <> role_b_id)
);
GRANT SELECT ON public.authz_role_conflicts TO authenticated;
GRANT ALL ON public.authz_role_conflicts TO service_role;
ALTER TABLE public.authz_role_conflicts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_conflicts read" ON public.authz_role_conflicts;
CREATE POLICY "authz_conflicts read" ON public.authz_role_conflicts FOR SELECT USING (true);
DROP POLICY IF EXISTS "authz_conflicts admin" ON public.authz_role_conflicts;
CREATE POLICY "authz_conflicts admin" ON public.authz_role_conflicts FOR ALL
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- authz_effective_permissions (closure)
CREATE TABLE IF NOT EXISTS public.authz_effective_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id UUID NOT NULL, permission_key TEXT NOT NULL,
  scope_type public.authz_scope_type NOT NULL DEFAULT 'global',
  scope_id UUID, org_id UUID,
  source_role_id UUID, source_binding_id UUID, condition JSONB,
  refreshed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_authz_ep_lookup ON public.authz_effective_permissions(principal_id, permission_key);
CREATE INDEX IF NOT EXISTS idx_authz_ep_scope ON public.authz_effective_permissions(scope_type, scope_id);
CREATE INDEX IF NOT EXISTS idx_authz_ep_org ON public.authz_effective_permissions(org_id);
GRANT SELECT ON public.authz_effective_permissions TO authenticated;
GRANT ALL ON public.authz_effective_permissions TO service_role;
ALTER TABLE public.authz_effective_permissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_ep read own" ON public.authz_effective_permissions;
CREATE POLICY "authz_ep read own" ON public.authz_effective_permissions FOR SELECT USING (
  principal_id = auth.uid() OR public.has_role(auth.uid(),'admin')
  OR (org_id IS NOT NULL AND public.has_org_role(auth.uid(), org_id, 'admin'))
);

-- authz_decision_log (append-only, hash-chained)
CREATE TABLE IF NOT EXISTS public.authz_decision_log (
  id BIGSERIAL PRIMARY KEY,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_id UUID, actor_id UUID, tenant_id UUID,
  action TEXT NOT NULL, resource_type TEXT, resource_id TEXT,
  decision public.authz_effect NOT NULL, reason TEXT,
  matched_policy_ids UUID[] NOT NULL DEFAULT '{}',
  matched_role_ids UUID[] NOT NULL DEFAULT '{}',
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  latency_ms INTEGER, prev_hash TEXT, hash TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_authz_dl_actor ON public.authz_decision_log(actor_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_authz_dl_tenant ON public.authz_decision_log(tenant_id, ts DESC);
CREATE INDEX IF NOT EXISTS idx_authz_dl_decision ON public.authz_decision_log(decision, ts DESC);
GRANT SELECT, INSERT ON public.authz_decision_log TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.authz_decision_log_id_seq TO authenticated;
GRANT ALL ON public.authz_decision_log TO service_role;
GRANT USAGE, SELECT, UPDATE ON SEQUENCE public.authz_decision_log_id_seq TO service_role;
ALTER TABLE public.authz_decision_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_dl append only" ON public.authz_decision_log;
CREATE POLICY "authz_dl append only" ON public.authz_decision_log FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "authz_dl read admin" ON public.authz_decision_log;
CREATE POLICY "authz_dl read admin" ON public.authz_decision_log FOR SELECT USING (
  public.has_role(auth.uid(),'admin')
  OR (tenant_id IS NOT NULL AND public.has_org_role(auth.uid(), tenant_id, 'admin'))
  OR actor_id = auth.uid()
);

-- authz_decision_cache
CREATE TABLE IF NOT EXISTS public.authz_decision_cache (
  cache_key TEXT PRIMARY KEY,
  principal_id UUID NOT NULL, tenant_id UUID,
  decision JSONB NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_authz_dc_principal ON public.authz_decision_cache(principal_id);
CREATE INDEX IF NOT EXISTS idx_authz_dc_expires ON public.authz_decision_cache(expires_at);
GRANT SELECT ON public.authz_decision_cache TO authenticated;
GRANT ALL ON public.authz_decision_cache TO service_role;
ALTER TABLE public.authz_decision_cache ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "authz_dc read own" ON public.authz_decision_cache;
CREATE POLICY "authz_dc read own" ON public.authz_decision_cache FOR SELECT USING (
  principal_id = auth.uid() OR public.has_role(auth.uid(),'admin')
);

-- Security-definer functions
CREATE OR REPLACE FUNCTION public.authz_has_permission(
  _user UUID, _perm TEXT, _resource JSONB DEFAULT '{}'::jsonb, _ctx JSONB DEFAULT '{}'::jsonb
) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.authz_effective_permissions ep
    WHERE ep.principal_id = _user
      AND (
        ep.permission_key = _perm OR ep.permission_key = '*'
        OR ep.permission_key = split_part(_perm,'.',1) || '.*'
        OR ep.permission_key = '*.' || split_part(_perm,'.',2)
      )
      AND (
        ep.scope_type = 'global'
        OR ep.scope_id::text = COALESCE(_resource->>'org_id', _resource->>'scope_id', _ctx->>'org_id')
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.authz_list_permissions(
  _user UUID, _scope JSONB DEFAULT '{}'::jsonb
) RETURNS SETOF TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT ep.permission_key
  FROM public.authz_effective_permissions ep
  WHERE ep.principal_id = _user
    AND (
      _scope ? 'org_id' IS FALSE OR ep.scope_type = 'global'
      OR ep.scope_id::text = _scope->>'org_id'
    );
$$;

CREATE OR REPLACE FUNCTION public.authz_assign_role(
  _principal UUID, _role_id UUID,
  _scope_type public.authz_scope_type DEFAULT 'global', _scope_id UUID DEFAULT NULL,
  _org_id UUID DEFAULT NULL, _valid_until TIMESTAMPTZ DEFAULT NULL,
  _justification TEXT DEFAULT NULL
) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _binding_id UUID; _actor UUID := auth.uid();
BEGIN
  IF _actor IS NULL THEN RAISE EXCEPTION 'authentication required'; END IF;
  IF NOT (public.has_role(_actor,'admin')
          OR (_org_id IS NOT NULL AND public.has_org_role(_actor, _org_id, 'admin'))) THEN
    RAISE EXCEPTION 'forbidden: role assignment requires admin';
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
END $$;

CREATE OR REPLACE FUNCTION public.authz_revoke_role(_binding_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _actor UUID := auth.uid(); _org UUID;
BEGIN
  SELECT org_id INTO _org FROM public.authz_role_bindings WHERE id = _binding_id;
  IF NOT (public.has_role(_actor,'admin')
          OR (_org IS NOT NULL AND public.has_org_role(_actor, _org, 'admin'))) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.authz_role_bindings
     SET revoked_at = now(), revoked_by = _actor, updated_at = now()
   WHERE id = _binding_id AND revoked_at IS NULL;
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.authz_rebuild_effective_permissions(_principal UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _count INTEGER;
BEGIN
  DELETE FROM public.authz_effective_permissions WHERE principal_id = _principal;
  WITH RECURSIVE role_chain AS (
    SELECT b.id AS binding_id, b.role_id, b.scope_type, b.scope_id, b.org_id, r.parent_role_id
    FROM public.authz_role_bindings b
    JOIN public.authz_roles r ON r.id = b.role_id
    WHERE b.principal_id = _principal AND b.revoked_at IS NULL
      AND (b.valid_until IS NULL OR b.valid_until > now())
      AND r.deleted_at IS NULL
    UNION ALL
    SELECT rc.binding_id, r.id, rc.scope_type, rc.scope_id, rc.org_id, r.parent_role_id
    FROM role_chain rc
    JOIN public.authz_roles r ON r.id = rc.parent_role_id
    WHERE r.deleted_at IS NULL
  )
  INSERT INTO public.authz_effective_permissions
    (principal_id, permission_key, scope_type, scope_id, org_id, source_role_id, source_binding_id, condition)
  SELECT DISTINCT _principal, p.key, rc.scope_type, rc.scope_id, rc.org_id, rc.role_id, rc.binding_id, rp.condition
  FROM role_chain rc
  JOIN public.authz_role_permissions rp ON rp.role_id = rc.role_id
  JOIN public.authz_permissions p ON p.id = rp.permission_id;
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END $$;

CREATE OR REPLACE FUNCTION public.authz_trg_rebuild_ep()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.authz_rebuild_effective_permissions(OLD.principal_id); RETURN OLD;
  ELSE
    PERFORM public.authz_rebuild_effective_permissions(NEW.principal_id); RETURN NEW;
  END IF;
END $$;
DROP TRIGGER IF EXISTS trg_authz_bindings_rebuild ON public.authz_role_bindings;
CREATE TRIGGER trg_authz_bindings_rebuild
AFTER INSERT OR UPDATE OR DELETE ON public.authz_role_bindings
FOR EACH ROW EXECUTE FUNCTION public.authz_trg_rebuild_ep();

CREATE OR REPLACE FUNCTION public.authz_trg_rebuild_all_for_role()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _r UUID; _p UUID;
BEGIN
  _r := COALESCE(NEW.role_id, OLD.role_id);
  FOR _p IN
    SELECT DISTINCT principal_id FROM public.authz_role_bindings
    WHERE role_id = _r AND revoked_at IS NULL
  LOOP
    PERFORM public.authz_rebuild_effective_permissions(_p);
  END LOOP;
  RETURN COALESCE(NEW, OLD);
END $$;
DROP TRIGGER IF EXISTS trg_authz_rp_rebuild ON public.authz_role_permissions;
CREATE TRIGGER trg_authz_rp_rebuild
AFTER INSERT OR UPDATE OR DELETE ON public.authz_role_permissions
FOR EACH ROW EXECUTE FUNCTION public.authz_trg_rebuild_all_for_role();

-- SEED permissions
INSERT INTO public.authz_permissions (key, resource, action, category, description, is_wildcard, is_dangerous) VALUES
  ('*','*','*','system','Full system access',true,true),
  ('tools.read','tools','read','tools','View tools',false,false),
  ('tools.create','tools','create','tools','Create tools',false,false),
  ('tools.update','tools','update','tools','Update tools',false,false),
  ('tools.delete','tools','delete','tools','Delete tools',false,true),
  ('tools.publish','tools','publish','tools','Publish tools',false,false),
  ('tools.execute','tools','execute','tools','Execute tools',false,false),
  ('tools.*','tools','*','tools','All tool actions',true,false),
  ('ai.read','ai','read','ai','View AI runs',false,false),
  ('ai.execute','ai','execute','ai','Run AI models',false,false),
  ('ai.configure','ai','configure','ai','Configure AI',false,false),
  ('ai.evaluate','ai','evaluate','ai','Run AI evaluations',false,false),
  ('ai.*','ai','*','ai','All AI actions',true,false),
  ('users.read','users','read','users','View users',false,false),
  ('users.manage','users','manage','users','Manage users',false,true),
  ('users.impersonate','users','impersonate','users','Impersonate users',false,true),
  ('users.delete','users','delete','users','Delete users',false,true),
  ('users.*','users','*','users','All user actions',true,true),
  ('orgs.read','orgs','read','orgs','View orgs',false,false),
  ('orgs.create','orgs','create','orgs','Create orgs',false,false),
  ('orgs.update','orgs','update','orgs','Update orgs',false,false),
  ('orgs.delete','orgs','delete','orgs','Delete orgs',false,true),
  ('orgs.suspend','orgs','suspend','orgs','Suspend orgs',false,true),
  ('orgs.*','orgs','*','orgs','All org actions',true,true),
  ('workspaces.read','workspaces','read','workspaces','View workspaces',false,false),
  ('workspaces.create','workspaces','create','workspaces','Create workspaces',false,false),
  ('workspaces.update','workspaces','update','workspaces','Update workspaces',false,false),
  ('workspaces.delete','workspaces','delete','workspaces','Delete workspaces',false,true),
  ('workspaces.*','workspaces','*','workspaces','All workspace actions',true,false),
  ('teams.read','teams','read','teams','View teams',false,false),
  ('teams.manage','teams','manage','teams','Manage teams',false,false),
  ('teams.*','teams','*','teams','All team actions',true,false),
  ('departments.read','departments','read','departments','View departments',false,false),
  ('departments.manage','departments','manage','departments','Manage departments',false,false),
  ('billing.read','billing','read','billing','View billing',false,false),
  ('billing.manage','billing','manage','billing','Manage billing',false,true),
  ('billing.refund','billing','refund','billing','Issue refunds',false,true),
  ('billing.*','billing','*','billing','All billing actions',true,true),
  ('cms.read','cms','read','cms','View CMS',false,false),
  ('cms.create','cms','create','cms','Create CMS',false,false),
  ('cms.update','cms','update','cms','Update CMS',false,false),
  ('cms.delete','cms','delete','cms','Delete CMS',false,false),
  ('cms.publish','cms','publish','cms','Publish CMS',false,false),
  ('cms.*','cms','*','cms','All CMS actions',true,false),
  ('files.read','files','read','files','View files',false,false),
  ('files.upload','files','upload','files','Upload files',false,false),
  ('files.delete','files','delete','files','Delete files',false,false),
  ('files.share','files','share','files','Share files',false,false),
  ('files.*','files','*','files','All file actions',true,false),
  ('api.read','api','read','api','View API',false,false),
  ('api.keys.manage','api','keys.manage','api','Manage API keys',false,true),
  ('api.webhooks.manage','api','webhooks.manage','api','Manage webhooks',false,false),
  ('api.*','api','*','api','All API actions',true,false),
  ('analytics.read','analytics','read','analytics','View analytics',false,false),
  ('analytics.export','analytics','export','analytics','Export analytics',false,false),
  ('audit.read','audit','read','audit','View audit',false,false),
  ('audit.export','audit','export','audit','Export audit',false,false),
  ('audit.*','audit','*','audit','All audit actions',true,false),
  ('admin.access','admin','access','admin','Access admin panel',false,false),
  ('admin.settings','admin','settings','admin','Manage platform settings',false,true),
  ('admin.feature_flags','admin','feature_flags','admin','Manage feature flags',false,true),
  ('admin.impersonate','admin','impersonate','admin','Impersonate any user',false,true),
  ('admin.break_glass','admin','break_glass','admin','Approve break-glass',false,true),
  ('admin.*','admin','*','admin','All admin actions',true,true),
  ('authz.roles.manage','authz','roles.manage','authz','Manage roles',false,true),
  ('authz.policies.manage','authz','policies.manage','authz','Manage policies',false,true),
  ('authz.bindings.manage','authz','bindings.manage','authz','Manage bindings',false,true),
  ('authz.simulate','authz','simulate','authz','Run simulator',false,false),
  ('authz.*','authz','*','authz','All authz admin',true,true),
  ('forum.read','forum','read','forum','View forums',false,false),
  ('forum.post','forum','post','forum','Post in forums',false,false),
  ('forum.moderate','forum','moderate','forum','Moderate forums',false,false),
  ('blog.read','blog','read','blog','View blog',false,false),
  ('blog.write','blog','write','blog','Write blog',false,false),
  ('blog.publish','blog','publish','blog','Publish blog',false,false),
  ('scim.access','scim','access','scim','Access SCIM API',false,true),
  ('webhooks.manage','webhooks','manage','webhooks','Manage webhooks',false,false)
ON CONFLICT (key) DO NOTHING;

-- SEED default system roles
INSERT INTO public.authz_roles (key, name, description, scope_type, is_system) VALUES
  ('super_admin','Super Administrator','Full platform access','global',true),
  ('org_admin','Organization Administrator','Full access within an organization','org',true),
  ('workspace_admin','Workspace Administrator','Full access within a workspace','workspace',true),
  ('team_lead','Team Lead','Team management','team',true),
  ('member','Member','Standard authenticated user','global',true),
  ('viewer','Viewer','Read-only access','global',true),
  ('service_account','Service Account','Machine-to-machine access','global',true)
ON CONFLICT (org_id, key) DO NOTHING;

DO $$
DECLARE _super UUID; _oadm UUID; _wadm UUID; _lead UUID; _mem UUID; _view UUID; _svc UUID;
BEGIN
  SELECT id INTO _super FROM public.authz_roles WHERE key='super_admin' AND org_id IS NULL;
  SELECT id INTO _oadm  FROM public.authz_roles WHERE key='org_admin' AND org_id IS NULL;
  SELECT id INTO _wadm  FROM public.authz_roles WHERE key='workspace_admin' AND org_id IS NULL;
  SELECT id INTO _lead  FROM public.authz_roles WHERE key='team_lead' AND org_id IS NULL;
  SELECT id INTO _mem   FROM public.authz_roles WHERE key='member' AND org_id IS NULL;
  SELECT id INTO _view  FROM public.authz_roles WHERE key='viewer' AND org_id IS NULL;
  SELECT id INTO _svc   FROM public.authz_roles WHERE key='service_account' AND org_id IS NULL;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _super, id FROM public.authz_permissions WHERE key='*'
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _oadm, id FROM public.authz_permissions WHERE key IN
    ('tools.*','ai.*','users.read','users.manage','orgs.read','orgs.update','workspaces.*','teams.*',
     'departments.read','departments.manage','billing.*','cms.*','files.*','api.*','analytics.read',
     'analytics.export','audit.read','audit.export','authz.roles.manage','authz.policies.manage',
     'authz.bindings.manage','authz.simulate','forum.moderate','blog.publish','webhooks.manage','scim.access')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _wadm, id FROM public.authz_permissions WHERE key IN
    ('tools.read','tools.create','tools.update','tools.publish','tools.execute',
     'ai.read','ai.execute','ai.configure','workspaces.read','workspaces.update',
     'teams.read','teams.manage','cms.read','cms.create','cms.update','cms.publish',
     'files.read','files.upload','files.delete','files.share','analytics.read','audit.read')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _lead, id FROM public.authz_permissions WHERE key IN
    ('tools.read','tools.execute','ai.read','ai.execute','teams.read','teams.manage',
     'workspaces.read','files.read','files.upload','files.share','analytics.read')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _mem, id FROM public.authz_permissions WHERE key IN
    ('tools.read','tools.execute','ai.read','ai.execute','workspaces.read','teams.read',
     'files.read','files.upload','cms.read','forum.read','forum.post','blog.read')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _view, id FROM public.authz_permissions WHERE key IN
    ('tools.read','ai.read','workspaces.read','teams.read','files.read','cms.read','forum.read','blog.read')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.authz_role_permissions (role_id, permission_id)
  SELECT _svc, id FROM public.authz_permissions WHERE key IN
    ('api.read','tools.read','ai.execute','files.read','files.upload','audit.read')
  ON CONFLICT DO NOTHING;
END $$;

INSERT INTO public.authz_policies (key, name, description, effect, priority, scope_type, enabled)
VALUES ('default_deny','Default Deny','Baseline deny','deny',0,'global',true)
ON CONFLICT (org_id, key) DO NOTHING;

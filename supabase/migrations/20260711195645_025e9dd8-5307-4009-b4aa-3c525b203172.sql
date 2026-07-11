-- Volume 4 | Identity, Access, Workflow Engine (idempotency_keys already exists, skipped)

DO $$ BEGIN
  CREATE TYPE public.org_role AS ENUM ('owner','editor','viewer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.orgs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  version INT NOT NULL DEFAULT 1
);
GRANT SELECT, INSERT, UPDATE ON public.orgs TO authenticated;
GRANT ALL ON public.orgs TO service_role;
ALTER TABLE public.orgs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.org_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.org_role NOT NULL,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id)
);
CREATE INDEX idx_org_memberships_user ON public.org_memberships(user_id);
CREATE INDEX idx_org_memberships_org  ON public.org_memberships(org_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_memberships TO authenticated;
GRANT ALL ON public.org_memberships TO service_role;
ALTER TABLE public.org_memberships ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_org_role(_user UUID, _org UUID, _role public.org_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_memberships
    WHERE user_id = _user AND org_id = _org AND role = _role AND accepted_at IS NOT NULL)
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(_user UUID, _org UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_memberships
    WHERE user_id = _user AND org_id = _org AND accepted_at IS NOT NULL)
$$;

CREATE POLICY "Members read own orgs" ON public.orgs FOR SELECT
  TO authenticated USING (public.is_org_member(auth.uid(), id) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Any auth can create org" ON public.orgs FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Owners update org" ON public.orgs FOR UPDATE
  TO authenticated USING (public.has_org_role(auth.uid(), id, 'owner') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Members read memberships in own orgs" ON public.org_memberships FOR SELECT
  TO authenticated USING (public.is_org_member(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owners manage memberships" ON public.org_memberships FOR ALL
  TO authenticated
  USING (public.has_org_role(auth.uid(), org_id, 'owner') OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_org_role(auth.uid(), org_id, 'owner') OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  parent_id UUID REFERENCES public.refresh_tokens(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  revoked_reason TEXT,
  user_agent TEXT,
  ip INET
);
CREATE INDEX idx_refresh_tokens_user ON public.refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_parent ON public.refresh_tokens(parent_id);
GRANT SELECT ON public.refresh_tokens TO authenticated;
GRANT ALL ON public.refresh_tokens TO service_role;
ALTER TABLE public.refresh_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads own tokens" ON public.refresh_tokens FOR SELECT
  TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.rotate_refresh_token(
  _old_hash TEXT, _new_hash TEXT, _ttl_seconds INT, _ua TEXT, _ip INET
) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_old public.refresh_tokens%ROWTYPE;
  v_new_id UUID;
BEGIN
  SELECT * INTO v_old FROM public.refresh_tokens WHERE token_hash = _old_hash;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_refresh_token'; END IF;
  IF v_old.revoked_at IS NOT NULL THEN
    WITH RECURSIVE chain AS (
      SELECT id FROM public.refresh_tokens WHERE id = v_old.id
      UNION ALL
      SELECT rt.id FROM public.refresh_tokens rt JOIN chain c ON rt.parent_id = c.id
    )
    UPDATE public.refresh_tokens SET revoked_at = now(), revoked_reason = 'reuse_detected'
    WHERE id IN (SELECT id FROM chain) AND revoked_at IS NULL;
    RAISE EXCEPTION 'refresh_token_reuse_detected';
  END IF;
  IF v_old.expires_at < now() THEN RAISE EXCEPTION 'refresh_token_expired'; END IF;
  UPDATE public.refresh_tokens SET revoked_at = now(), revoked_reason = 'rotated' WHERE id = v_old.id;
  INSERT INTO public.refresh_tokens(user_id, token_hash, parent_id, expires_at, user_agent, ip)
  VALUES (v_old.user_id, _new_hash, v_old.id, now() + make_interval(secs => _ttl_seconds), _ua, _ip)
  RETURNING id INTO v_new_id;
  RETURN v_new_id;
END $$;

CREATE TABLE public.workflow_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  content_type TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  states JSONB NOT NULL,
  transitions JSONB NOT NULL,
  approval_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(slug, version)
);
CREATE INDEX idx_wf_defs_content_type ON public.workflow_definitions(content_type) WHERE active;
GRANT SELECT ON public.workflow_definitions TO authenticated;
GRANT ALL ON public.workflow_definitions TO service_role;
ALTER TABLE public.workflow_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Auth reads active defs" ON public.workflow_definitions FOR SELECT
  TO authenticated USING (active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage defs" ON public.workflow_definitions FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TABLE public.workflow_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  definition_id UUID NOT NULL REFERENCES public.workflow_definitions(id) ON DELETE RESTRICT,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  org_id UUID REFERENCES public.orgs(id) ON DELETE CASCADE,
  current_state TEXT NOT NULL,
  initiated_by UUID REFERENCES auth.users(id),
  assigned_to UUID REFERENCES auth.users(id),
  due_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_wf_inst_target ON public.workflow_instances(target_type, target_id);
CREATE INDEX idx_wf_inst_org ON public.workflow_instances(org_id);
CREATE INDEX idx_wf_inst_assignee ON public.workflow_instances(assigned_to) WHERE assigned_to IS NOT NULL;
GRANT SELECT ON public.workflow_instances TO authenticated;
GRANT ALL ON public.workflow_instances TO service_role;
ALTER TABLE public.workflow_instances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Actors/assignees/org read instances" ON public.workflow_instances FOR SELECT
  TO authenticated USING (
    initiated_by = auth.uid()
    OR assigned_to = auth.uid()
    OR (org_id IS NOT NULL AND public.is_org_member(auth.uid(), org_id))
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'moderator')
  );

CREATE TABLE public.workflow_transitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id UUID NOT NULL REFERENCES public.workflow_instances(id) ON DELETE CASCADE,
  from_state TEXT,
  to_state TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  reason TEXT,
  request_id TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_wf_trans_instance ON public.workflow_transitions(instance_id);
GRANT SELECT ON public.workflow_transitions TO authenticated;
GRANT ALL ON public.workflow_transitions TO service_role;
ALTER TABLE public.workflow_transitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read transitions via instance visibility" ON public.workflow_transitions FOR SELECT
  TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.workflow_instances wi
      WHERE wi.id = instance_id AND (
        wi.initiated_by = auth.uid()
        OR wi.assigned_to = auth.uid()
        OR (wi.org_id IS NOT NULL AND public.is_org_member(auth.uid(), wi.org_id))
        OR public.has_role(auth.uid(), 'admin')
        OR public.has_role(auth.uid(), 'moderator')
      )
    )
  );

CREATE OR REPLACE FUNCTION public.workflow_transition(
  _instance_id UUID, _action TEXT, _reason TEXT DEFAULT NULL, _request_id TEXT DEFAULT NULL
) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_inst public.workflow_instances%ROWTYPE;
  v_def public.workflow_definitions%ROWTYPE;
  v_to TEXT;
BEGIN
  SELECT * INTO v_inst FROM public.workflow_instances WHERE id = _instance_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'workflow_instance_not_found'; END IF;
  SELECT * INTO v_def FROM public.workflow_definitions WHERE id = v_inst.definition_id;
  SELECT (t->>'to') INTO v_to
  FROM jsonb_array_elements(v_def.transitions) t
  WHERE t->>'from' = v_inst.current_state AND t->>'action' = _action
  LIMIT 1;
  IF v_to IS NULL THEN RAISE EXCEPTION 'invalid_transition: % from %', _action, v_inst.current_state; END IF;
  INSERT INTO public.workflow_transitions(instance_id, from_state, to_state, actor_id, action, reason, request_id)
  VALUES (v_inst.id, v_inst.current_state, v_to, auth.uid(), _action, _reason, _request_id);
  UPDATE public.workflow_instances SET current_state = v_to, updated_at = now() WHERE id = v_inst.id;
  RETURN v_to;
END $$;

CREATE TRIGGER trg_orgs_updated BEFORE UPDATE ON public.orgs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_org_memberships_updated BEFORE UPDATE ON public.org_memberships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_wf_defs_updated BEFORE UPDATE ON public.workflow_definitions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_wf_inst_updated BEFORE UPDATE ON public.workflow_instances
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

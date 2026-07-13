
-- SCIM tokens per org (bearer tokens hashed with sha256)
CREATE TABLE public.scim_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  token_prefix text NOT NULL,
  scopes text[] NOT NULL DEFAULT ARRAY['users:read','users:write','groups:read','groups:write'],
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_scim_tokens_org ON public.scim_tokens(org_id) WHERE revoked_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scim_tokens TO authenticated;
GRANT ALL ON public.scim_tokens TO service_role;
ALTER TABLE public.scim_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins view scim tokens" ON public.scim_tokens
  FOR SELECT TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "Org admins insert scim tokens" ON public.scim_tokens
  FOR INSERT TO authenticated
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "Org admins update scim tokens" ON public.scim_tokens
  FOR UPDATE TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "Org admins delete scim tokens" ON public.scim_tokens
  FOR DELETE TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id));

CREATE TRIGGER trg_scim_tokens_updated_at
  BEFORE UPDATE ON public.scim_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add scim identity fields to org_memberships
ALTER TABLE public.org_memberships
  ADD COLUMN IF NOT EXISTS scim_external_id text,
  ADD COLUMN IF NOT EXISTS scim_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS scim_managed boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS uq_org_memberships_scim_external
  ON public.org_memberships(org_id, scim_external_id)
  WHERE scim_external_id IS NOT NULL;

-- SCIM groups
CREATE TABLE public.scim_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  external_id text,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(org_id, display_name)
);
CREATE UNIQUE INDEX uq_scim_groups_external ON public.scim_groups(org_id, external_id) WHERE external_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scim_groups TO authenticated;
GRANT ALL ON public.scim_groups TO service_role;
ALTER TABLE public.scim_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins manage scim groups" ON public.scim_groups
  FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));

CREATE TRIGGER trg_scim_groups_updated_at
  BEFORE UPDATE ON public.scim_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SCIM group members
CREATE TABLE public.scim_group_members (
  group_id uuid NOT NULL REFERENCES public.scim_groups(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.org_memberships(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, membership_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scim_group_members TO authenticated;
GRANT ALL ON public.scim_group_members TO service_role;
ALTER TABLE public.scim_group_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org admins manage scim group members" ON public.scim_group_members
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.scim_groups g
    WHERE g.id = scim_group_members.group_id
      AND public.is_org_admin(auth.uid(), g.org_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.scim_groups g
    WHERE g.id = scim_group_members.group_id
      AND public.is_org_admin(auth.uid(), g.org_id)
  ));

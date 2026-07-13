
CREATE OR REPLACE FUNCTION public.is_org_admin(_user uuid, _org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.org_memberships WHERE user_id = _user AND org_id = _org AND role IN ('owner'::org_role, 'admin'::org_role)); $$;

CREATE OR REPLACE FUNCTION public.is_org_member(_user uuid, _org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.org_memberships WHERE user_id = _user AND org_id = _org); $$;

CREATE UNIQUE INDEX IF NOT EXISTS ux_org_memberships_org_user ON public.org_memberships(org_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_org_memberships_single_owner ON public.org_memberships(org_id) WHERE role = 'owner'::org_role;
CREATE INDEX IF NOT EXISTS ix_org_memberships_user ON public.org_memberships(user_id);

ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS org_id uuid REFERENCES public.orgs(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
CREATE INDEX IF NOT EXISTS ix_workspaces_org ON public.workspaces(org_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_workspace_members_ws_user ON public.workspace_members(workspace_id, user_id) WHERE user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
  parent_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  name text NOT NULL, slug text NOT NULL, description text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT ux_teams_org_slug UNIQUE (org_id, slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO authenticated;
GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_teams_org ON public.teams(org_id);
CREATE INDEX IF NOT EXISTS ix_teams_parent ON public.teams(parent_team_id);

CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('lead','member','guest')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_team_members_user ON public.team_members(user_id);

CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  parent_department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  name text NOT NULL, code text, cost_center text, business_unit text,
  manager_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT ux_departments_org_code UNIQUE (org_id, code)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO authenticated;
GRANT ALL ON public.departments TO service_role;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_departments_org ON public.departments(org_id);
CREATE INDEX IF NOT EXISTS ix_departments_parent ON public.departments(parent_department_id);

CREATE TABLE IF NOT EXISTS public.department_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('manager','member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (department_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.department_members TO authenticated;
GRANT ALL ON public.department_members TO service_role;
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_department_members_user ON public.department_members(user_id);

CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.org_role NOT NULL DEFAULT 'member',
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invitations TO authenticated;
GRANT ALL ON public.invitations TO service_role;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS ix_invitations_org ON public.invitations(org_id);
CREATE INDEX IF NOT EXISTS ix_invitations_email ON public.invitations(lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS ux_invitations_pending ON public.invitations(org_id, lower(email)) WHERE accepted_at IS NULL AND revoked_at IS NULL;

DROP TRIGGER IF EXISTS trg_teams_updated_at ON public.teams;
CREATE TRIGGER trg_teams_updated_at BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS trg_invitations_updated_at ON public.invitations;
CREATE TRIGGER trg_invitations_updated_at BEFORE UPDATE ON public.invitations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS trg_workspaces_updated_at ON public.workspaces;
CREATE TRIGGER trg_workspaces_updated_at BEFORE UPDATE ON public.workspaces FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.prevent_team_cycle()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE cur uuid := NEW.parent_team_id; depth int := 0;
BEGIN
  WHILE cur IS NOT NULL LOOP
    IF cur = NEW.id THEN RAISE EXCEPTION 'team hierarchy cycle detected'; END IF;
    depth := depth + 1;
    IF depth > 6 THEN RAISE EXCEPTION 'team hierarchy too deep (max 5)'; END IF;
    SELECT parent_team_id INTO cur FROM public.teams WHERE id = cur;
  END LOOP;
  RETURN NEW;
END$$;
DROP TRIGGER IF EXISTS trg_teams_cycle ON public.teams;
CREATE TRIGGER trg_teams_cycle BEFORE INSERT OR UPDATE OF parent_team_id ON public.teams
  FOR EACH ROW WHEN (NEW.parent_team_id IS NOT NULL) EXECUTE FUNCTION public.prevent_team_cycle();

CREATE OR REPLACE FUNCTION public.prevent_department_cycle()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE cur uuid := NEW.parent_department_id; depth int := 0;
BEGIN
  WHILE cur IS NOT NULL LOOP
    IF cur = NEW.id THEN RAISE EXCEPTION 'department hierarchy cycle detected'; END IF;
    depth := depth + 1;
    IF depth > 9 THEN RAISE EXCEPTION 'department hierarchy too deep (max 8)'; END IF;
    SELECT parent_department_id INTO cur FROM public.departments WHERE id = cur;
  END LOOP;
  RETURN NEW;
END$$;
DROP TRIGGER IF EXISTS trg_departments_cycle ON public.departments;
CREATE TRIGGER trg_departments_cycle BEFORE INSERT OR UPDATE OF parent_department_id ON public.departments
  FOR EACH ROW WHEN (NEW.parent_department_id IS NOT NULL) EXECUTE FUNCTION public.prevent_department_cycle();

DROP POLICY IF EXISTS "org members read teams" ON public.teams;
CREATE POLICY "org members read teams" ON public.teams FOR SELECT TO authenticated
  USING (public.is_org_member(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "org admins write teams" ON public.teams;
CREATE POLICY "org admins write teams" ON public.teams FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "team members read" ON public.team_members;
CREATE POLICY "team members read" ON public.team_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND public.is_org_member(auth.uid(), t.org_id)));
DROP POLICY IF EXISTS "org admins write team members" ON public.team_members;
CREATE POLICY "org admins write team members" ON public.team_members FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND public.is_org_admin(auth.uid(), t.org_id)))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS (SELECT 1 FROM public.teams t WHERE t.id = team_id AND public.is_org_admin(auth.uid(), t.org_id)));

DROP POLICY IF EXISTS "org members read departments" ON public.departments;
CREATE POLICY "org members read departments" ON public.departments FOR SELECT TO authenticated
  USING (public.is_org_member(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role));
DROP POLICY IF EXISTS "org admins write departments" ON public.departments;
CREATE POLICY "org admins write departments" ON public.departments FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "dept members read" ON public.department_members;
CREATE POLICY "dept members read" ON public.department_members FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role)
    OR EXISTS (SELECT 1 FROM public.departments d WHERE d.id = department_id AND public.is_org_member(auth.uid(), d.org_id)));
DROP POLICY IF EXISTS "org admins write dept members" ON public.department_members;
CREATE POLICY "org admins write dept members" ON public.department_members FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS (SELECT 1 FROM public.departments d WHERE d.id = department_id AND public.is_org_admin(auth.uid(), d.org_id)))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR EXISTS (SELECT 1 FROM public.departments d WHERE d.id = department_id AND public.is_org_admin(auth.uid(), d.org_id)));

DROP POLICY IF EXISTS "org admins read invitations" ON public.invitations;
CREATE POLICY "org admins read invitations" ON public.invitations FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.is_org_admin(auth.uid(), org_id)
    OR lower(email) = lower((auth.jwt() ->> 'email')));
DROP POLICY IF EXISTS "org admins write invitations" ON public.invitations;
CREATE POLICY "org admins write invitations" ON public.invitations FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id) OR public.has_role(auth.uid(), 'admin'::app_role));


-- 1) permissions catalog
CREATE TABLE IF NOT EXISTS public.permissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  label       text NOT NULL,
  description text,
  group_name  text NOT NULL DEFAULT 'general',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.permissions TO authenticated;
GRANT ALL    ON public.permissions TO service_role;

ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage permissions catalog"
  ON public.permissions
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

CREATE INDEX IF NOT EXISTS idx_permissions_group ON public.permissions(group_name);

CREATE TRIGGER update_permissions_updated_at
  BEFORE UPDATE ON public.permissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2) role_permissions mapping (role as TEXT for flexibility / custom roles later)
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role            text NOT NULL,
  permission_slug text NOT NULL REFERENCES public.permissions(slug) ON DELETE CASCADE,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, permission_slug)
);

GRANT SELECT ON public.role_permissions TO authenticated;
GRANT ALL    ON public.role_permissions TO service_role;

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage role_permissions"
  ON public.role_permissions
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON public.role_permissions(role);
CREATE INDEX IF NOT EXISTS idx_role_permissions_slug ON public.role_permissions(permission_slug);

-- 3) has_permission() helper
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _slug text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role::text
    WHERE ur.user_id = _user_id
      AND rp.permission_slug = _slug
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_permission(uuid, text) FROM anon;
GRANT  EXECUTE ON FUNCTION public.has_permission(uuid, text) TO authenticated, service_role;

-- 4) audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action      text NOT NULL,
  entity_type text,
  entity_id   text,
  diff        jsonb,
  ip_address  inet,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL            ON public.audit_logs TO service_role;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read audit logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

CREATE POLICY "Authenticated users insert their own audit rows"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid() OR actor_id IS NULL);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor      ON public.audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity     ON public.audit_logs (entity_type, entity_id);

CREATE OR REPLACE FUNCTION public.log_audit(
  _action      text,
  _entity_type text DEFAULT NULL,
  _entity_id   text DEFAULT NULL,
  _diff        jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _id uuid;
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, diff)
  VALUES (auth.uid(), _action, _entity_type, _entity_id, _diff)
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) FROM anon;
GRANT  EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) TO authenticated, service_role;

-- 5) Seed core permission catalog
INSERT INTO public.permissions (slug, label, description, group_name) VALUES
  ('users.view',        'View users',              'See the list of users',                              'users'),
  ('users.manage',      'Manage users',            'Edit, suspend, or delete users',                     'users'),
  ('roles.assign',      'Assign roles',            'Grant or revoke user roles',                         'users'),
  ('permissions.manage','Manage permissions',      'Edit the permission catalog and role mapping',       'users'),
  ('tools.view',        'View tools',              'See tools in the admin panel',                       'tools'),
  ('tools.manage',      'Manage tools',            'Create, edit, publish, delete tools',                'tools'),
  ('categories.manage', 'Manage categories',       'Create, edit, reorder categories',                   'tools'),
  ('blog.view',         'View blog posts',         'See drafts and published posts',                     'content'),
  ('blog.author',       'Author blog posts',       'Create and edit own posts',                          'content'),
  ('blog.publish',      'Publish blog posts',      'Publish, unpublish, schedule posts',                 'content'),
  ('blog.moderate',     'Moderate blog comments',  'Approve, hide, delete comments',                     'content'),
  ('docs.manage',       'Manage documentation',    'Create, edit, publish docs pages',                   'content'),
  ('seo.manage',        'Manage SEO',              'Edit meta, redirects, sitemap',                      'settings'),
  ('settings.manage',   'Manage site settings',    'Edit site-wide settings and feature flags',          'settings'),
  ('email.manage',      'Manage email templates',  'Edit templates and view delivery logs',              'settings'),
  ('billing.view',      'View billing',            'See plans, subscriptions, invoices',                 'billing'),
  ('billing.manage',    'Manage billing',          'Edit plans, issue refunds, manage coupons',          'billing'),
  ('ai.manage',         'Manage AI',               'Configure AI models, prompts, credits',              'ai'),
  ('analytics.view',    'View analytics',          'Access dashboards and reports',                      'observability'),
  ('audit.view',        'View audit logs',         'Read the audit trail',                               'observability'),
  ('system.view',       'View system health',      'See server, queue, and database health',             'observability')
ON CONFLICT (slug) DO NOTHING;

-- 6) Seed default role -> permission mapping
INSERT INTO public.role_permissions (role, permission_slug)
SELECT 'super_admin', slug FROM public.permissions
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_slug)
SELECT 'admin', slug FROM public.permissions
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_slug)
SELECT 'manager', slug FROM public.permissions
WHERE slug NOT IN ('permissions.manage', 'billing.manage')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role, permission_slug) VALUES
  ('editor', 'tools.view'),
  ('editor', 'blog.view'),
  ('editor', 'blog.author'),
  ('editor', 'blog.publish'),
  ('editor', 'blog.moderate'),
  ('editor', 'docs.manage'),
  ('editor', 'seo.manage'),
  ('author', 'blog.view'),
  ('author', 'blog.author'),
  ('moderator', 'blog.moderate'),
  ('moderator', 'users.view'),
  ('support', 'users.view'),
  ('support', 'audit.view'),
  ('support', 'analytics.view'),
  ('developer', 'tools.view'),
  ('developer', 'analytics.view'),
  ('developer', 'system.view'),
  ('billing_manager', 'billing.view'),
  ('billing_manager', 'billing.manage'),
  ('marketing_manager', 'blog.view'),
  ('marketing_manager', 'blog.author'),
  ('marketing_manager', 'blog.publish'),
  ('marketing_manager', 'seo.manage'),
  ('marketing_manager', 'email.manage'),
  ('marketing_manager', 'analytics.view'),
  ('ai_manager', 'ai.manage'),
  ('ai_manager', 'analytics.view')
ON CONFLICT DO NOTHING;

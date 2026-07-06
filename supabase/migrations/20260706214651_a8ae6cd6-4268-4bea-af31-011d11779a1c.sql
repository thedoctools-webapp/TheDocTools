
-- 1. domain_contexts
CREATE TABLE IF NOT EXISTS public.domain_contexts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  owner_team TEXT,
  purpose TEXT,
  boundary_rule TEXT,
  depends_on TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  lifecycle TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.domain_contexts TO authenticated;
GRANT ALL ON public.domain_contexts TO service_role;

ALTER TABLE public.domain_contexts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view domain contexts"
  ON public.domain_contexts FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage domain contexts"
  ON public.domain_contexts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_domain_contexts_updated_at
  BEFORE UPDATE ON public.domain_contexts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. domain_entities
CREATE TABLE IF NOT EXISTS public.domain_entities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  context_id UUID NOT NULL REFERENCES public.domain_contexts(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  physical_table TEXT,
  is_aggregate_root BOOLEAN NOT NULL DEFAULT false,
  lifecycle TEXT NOT NULL DEFAULT 'active',
  invariants TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (context_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_domain_entities_context ON public.domain_entities(context_id);
CREATE INDEX IF NOT EXISTS idx_domain_entities_table ON public.domain_entities(physical_table);

GRANT SELECT ON public.domain_entities TO authenticated;
GRANT ALL ON public.domain_entities TO service_role;

ALTER TABLE public.domain_entities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view domain entities"
  ON public.domain_entities FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage domain entities"
  ON public.domain_entities FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_domain_entities_updated_at
  BEFORE UPDATE ON public.domain_entities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Seed contexts
INSERT INTO public.domain_contexts (slug, name, owner_team, purpose, boundary_rule, depends_on, lifecycle, sort_order) VALUES
  ('identity',        'Identity',         'Auth',      'Who the actor is',                              'Never store credentials outside Supabase Auth',        ARRAY[]::TEXT[],                                 'active',  10),
  ('access-control',  'Access Control',   'Platform',  'What the actor may do',                         'Roles/permissions never stored on Identity records',   ARRAY['identity'],                               'active',  20),
  ('tenancy',         'Tenancy',          'Platform',  'Which organization owns the data',              'Every workspace-scoped model reserves tenant_id',      ARRAY['identity'],                               'planned', 30),
  ('collaboration',   'Collaboration',    'Product',   'Workspaces, teams, members, invites',           'Workspace is the aggregate root for team assets',      ARRAY['identity','access-control'],              'active',  40),
  ('cms',             'Content (CMS)',    'Content',   'Blog, docs, revisions, comments',               'Publish workflow drives visibility, not deletion',     ARRAY['identity','taxonomy','media'],            'active',  50),
  ('taxonomy',        'Taxonomy',         'Content',   'Categories, tags, related links',               'Shared vocabulary; owns no domain entities',           ARRAY[]::TEXT[],                                 'active',  60),
  ('media',           'Media',            'Product',   'Files, screenshots, storage refs',              'Metadata in DB, bytes in Storage',                     ARRAY['identity'],                               'active',  70),
  ('tool-catalog',    'Tool Catalog',     'Product',   'Tools, versions, screenshots, ratings, usage',  'Public reads, authored writes',                        ARRAY['taxonomy','identity'],                    'active',  80),
  ('notifications',   'Notifications',    'Platform',  'User-facing messages and prefs',                'Fan-out via triggers; never inline in request path',   ARRAY['identity'],                               'active',  90),
  ('audit',           'Activity / Audit', 'Platform',  'Immutable action history',                      'Append-only; RLS forbids update/delete',               ARRAY[]::TEXT[],                                 'active', 100),
  ('analytics',       'Analytics',        'Platform',  'Events, page views, rollups',                   'Never joined into request-time queries',               ARRAY[]::TEXT[],                                 'active', 110),
  ('public-api',      'Public API',       'Platform',  'API keys, scopes, request logs, webhooks',      'Keys hashed, never rendered after creation',           ARRAY['identity','access-control'],              'active', 120),
  ('administration',  'Administration',   'Platform',  'Admin actions, feature flags, site settings',   'Elevated policies only via SECURITY DEFINER',          ARRAY[]::TEXT[],                                 'active', 130),
  ('billing',         'Billing',          'Commerce',  'Plans, subscriptions, invoices, coupons',       'Ledger is append-only',                                ARRAY['identity','collaboration'],               'active', 140),
  ('marketplace',     'Marketplace',      'Commerce',  'Listings, versions, installs, payouts',         'Listing is the aggregate root',                        ARRAY['identity','billing'],                     'active', 150),
  ('ai',              'AI',               'Product',   'Prompts, runs, credits, embeddings',            'Adapter layer; providers swappable',                   ARRAY['identity','billing'],                     'active', 160),
  ('enterprise',      'Enterprise',       'Sales',     'SSO configs, quotes, tenant themes',            'Per-tenant isolation',                                 ARRAY['tenancy'],                                'planned', 170)
ON CONFLICT (slug) DO NOTHING;

-- 4. Seed a starter set of entities pointing at existing physical tables
INSERT INTO public.domain_entities (context_id, slug, name, physical_table, is_aggregate_root, lifecycle, description)
SELECT c.id, e.slug, e.name, e.physical_table, e.is_aggregate_root, 'active', e.description
FROM public.domain_contexts c
JOIN (VALUES
  ('identity',       'profile',            'User Profile',           'profiles',              true,  'Public-facing user profile mirrored from auth.users'),
  ('access-control', 'user_role',          'User Role Assignment',   'user_roles',            false, 'Role assignments per user; never stored on profiles'),
  ('access-control', 'permission',         'Permission',             'permissions',           true,  'Fine-grained permission slugs'),
  ('access-control', 'role_permission',    'Role Permission',        'role_permissions',      false, 'Join between role and permission'),
  ('collaboration',  'workspace',          'Workspace',              'workspaces',            true,  'Team aggregate root'),
  ('collaboration',  'workspace_member',   'Workspace Member',       'workspace_members',     false, 'Membership within a workspace'),
  ('cms',            'blog_post',          'Blog Post',              'blog_posts',            true,  'Blog aggregate root'),
  ('cms',            'doc_page',           'Documentation Page',     'doc_pages',             true,  'Docs aggregate root'),
  ('taxonomy',       'category',           'Category',               'categories',            true,  'Hierarchical category'),
  ('tool-catalog',   'tool',               'Tool',                   'tools',                 true,  'Catalog tool aggregate root'),
  ('notifications',  'notification',       'Notification',           'notifications',         true,  'User-facing message'),
  ('audit',          'audit_log',          'Audit Log',              'audit_logs',            true,  'Append-only action ledger'),
  ('analytics',      'event',              'Analytics Event',        'events',                false, 'Raw analytics event'),
  ('public-api',     'api_key',            'API Key',                'api_keys',              true,  'Hashed public API key'),
  ('public-api',     'webhook',            'Webhook',                'webhooks',              true,  'Outbound webhook target'),
  ('administration', 'site_setting',       'Site Setting',           'site_settings',         true,  'Global/env-scoped configuration'),
  ('administration', 'feature_flag',       'Feature Flag',           'feature_flags',         true,  'Rollout flag'),
  ('billing',        'plan',               'Plan',                   'plans',                 true,  'Billing plan definition'),
  ('billing',        'subscription',       'Subscription',           'subscriptions',         true,  'Active subscription'),
  ('billing',        'invoice',            'Invoice',                'invoices',              true,  'Billing invoice'),
  ('ai',             'ai_run',             'AI Run',                 'ai_runs',               true,  'Single AI generation invocation'),
  ('ai',             'ai_credit',          'AI Credit Balance',      'ai_credits',            false, 'Per-user credit balance'),
  ('marketplace',    'marketplace_listing','Marketplace Listing',    'marketplace_listings',  true,  'Marketplace listing aggregate root')
) AS e(context_slug, slug, name, physical_table, is_aggregate_root, description) ON c.slug = e.context_slug
ON CONFLICT (context_id, slug) DO NOTHING;

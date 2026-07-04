
-- ============================================================
-- Phase 4: Scale
-- ============================================================

-- Tenants (white-label)
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  plan text NOT NULL DEFAULT 'standard',
  status text NOT NULL DEFAULT 'active',
  contact_email text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenants TO authenticated;
GRANT SELECT ON public.tenants TO anon;
GRANT ALL ON public.tenants TO service_role;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views active tenants"
  ON public.tenants FOR SELECT USING (status = 'active');
CREATE POLICY "Admins manage tenants"
  ON public.tenants FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_tenants_updated BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tenant domains
CREATE TABLE public.tenant_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  domain text NOT NULL UNIQUE,
  is_primary boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  verification_token text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_domains TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_domains TO authenticated;
GRANT ALL ON public.tenant_domains TO service_role;
ALTER TABLE public.tenant_domains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views verified domains"
  ON public.tenant_domains FOR SELECT USING (is_verified = true);
CREATE POLICY "Admins manage domains"
  ON public.tenant_domains FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX idx_tenant_domains_tenant ON public.tenant_domains(tenant_id);
CREATE TRIGGER trg_tenant_domains_updated BEFORE UPDATE ON public.tenant_domains
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tenant themes
CREATE TABLE public.tenant_themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES public.tenants(id) ON DELETE CASCADE,
  logo_url text,
  favicon_url text,
  primary_color text,
  accent_color text,
  background_color text,
  font_pair text,
  css_overrides text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_themes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tenant_themes TO authenticated;
GRANT ALL ON public.tenant_themes TO service_role;
ALTER TABLE public.tenant_themes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views themes"
  ON public.tenant_themes FOR SELECT USING (true);
CREATE POLICY "Admins manage themes"
  ON public.tenant_themes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_tenant_themes_updated BEFORE UPDATE ON public.tenant_themes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Developer OAuth applications
CREATE TABLE public.developer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  homepage_url text,
  description text,
  redirect_uris text[] NOT NULL DEFAULT '{}',
  client_id text NOT NULL UNIQUE,
  client_secret_hash text NOT NULL,
  is_confidential boolean NOT NULL DEFAULT true,
  scopes text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_applications TO authenticated;
GRANT ALL ON public.developer_applications TO service_role;
ALTER TABLE public.developer_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages own apps"
  ON public.developer_applications FOR ALL TO authenticated
  USING (owner_id = auth.uid()
    OR public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (owner_id = auth.uid()
    OR public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX idx_dev_apps_owner ON public.developer_applications(owner_id);
CREATE TRIGGER trg_dev_apps_updated BEFORE UPDATE ON public.developer_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- OpenAPI specs
CREATE TABLE public.openapi_specs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL UNIQUE,
  spec jsonb NOT NULL,
  notes text,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.openapi_specs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.openapi_specs TO authenticated;
GRANT ALL ON public.openapi_specs TO service_role;
ALTER TABLE public.openapi_specs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views specs"
  ON public.openapi_specs FOR SELECT USING (true);
CREATE POLICY "Admins manage specs"
  ON public.openapi_specs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_openapi_updated BEFORE UPDATE ON public.openapi_specs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- API scopes catalog
CREATE TABLE public.api_scopes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.api_scopes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.api_scopes TO authenticated;
GRANT ALL ON public.api_scopes TO service_role;
ALTER TABLE public.api_scopes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views scopes"
  ON public.api_scopes FOR SELECT USING (true);
CREATE POLICY "Admins manage scopes"
  ON public.api_scopes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

-- Service logs
CREATE TABLE public.service_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service text NOT NULL,
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_id text,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.service_logs TO authenticated;
GRANT ALL ON public.service_logs TO service_role;
ALTER TABLE public.service_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view logs"
  ON public.service_logs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX idx_service_logs_created ON public.service_logs(created_at DESC);
CREATE INDEX idx_service_logs_service ON public.service_logs(service, created_at DESC);

-- Error reports
CREATE TABLE public.error_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text NOT NULL UNIQUE,
  service text NOT NULL,
  message text NOT NULL,
  stack text,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  count integer NOT NULL DEFAULT 1,
  resolved boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.error_reports TO authenticated;
GRANT ALL ON public.error_reports TO service_role;
ALTER TABLE public.error_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view errors"
  ON public.error_reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins update errors"
  ON public.error_reports FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX idx_error_reports_last_seen ON public.error_reports(last_seen_at DESC);
CREATE TRIGGER trg_error_reports_updated BEFORE UPDATE ON public.error_reports
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Feature flags
CREATE TABLE public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  description text,
  is_enabled boolean NOT NULL DEFAULT false,
  rollout_percentage integer NOT NULL DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
  audience jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.feature_flags TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.feature_flags TO authenticated;
GRANT ALL ON public.feature_flags TO service_role;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone views flags"
  ON public.feature_flags FOR SELECT USING (true);
CREATE POLICY "Admins manage flags"
  ON public.feature_flags FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_feature_flags_updated BEFORE UPDATE ON public.feature_flags
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Per-user overrides
CREATE TABLE public.feature_flag_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flag_slug text NOT NULL REFERENCES public.feature_flags(slug) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_enabled boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flag_slug, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.feature_flag_overrides TO authenticated;
GRANT ALL ON public.feature_flag_overrides TO service_role;
ALTER TABLE public.feature_flag_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User views own overrides"
  ON public.feature_flag_overrides FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR public.has_role(auth.uid(),'admin')
    OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins manage overrides"
  ON public.feature_flag_overrides FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));


-- 1. app_environments table
CREATE TABLE IF NOT EXISTS public.app_environments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'lower',
  is_production BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.app_environments TO authenticated;
GRANT ALL ON public.app_environments TO service_role;

ALTER TABLE public.app_environments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view environments"
  ON public.app_environments FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can manage environments"
  ON public.app_environments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_app_environments_updated_at
  BEFORE UPDATE ON public.app_environments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed standard environments
INSERT INTO public.app_environments (slug, label, tier, is_production, sort_order, description) VALUES
  ('local',   'Local',       'lower',   false, 10, 'Developer laptop inner loop'),
  ('dev',     'Development', 'lower',   false, 20, 'Integration on main branch'),
  ('qa',      'QA',          'lower',   false, 30, 'Test automation and exploratory testing'),
  ('staging', 'Staging',     'preprod', false, 40, 'Pre-production release gate'),
  ('prod',    'Production',  'prod',    true,  50, 'Live customer traffic')
ON CONFLICT (slug) DO NOTHING;

-- 2. env_config_history audit table
CREATE TABLE IF NOT EXISTS public.env_config_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  environment TEXT NOT NULL,
  resolved_from TEXT NOT NULL,
  resolver UUID,
  value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_env_config_history_key ON public.env_config_history(key);
CREATE INDEX IF NOT EXISTS idx_env_config_history_env ON public.env_config_history(environment);
CREATE INDEX IF NOT EXISTS idx_env_config_history_created ON public.env_config_history(created_at DESC);

GRANT SELECT ON public.env_config_history TO authenticated;
GRANT ALL ON public.env_config_history TO service_role;

ALTER TABLE public.env_config_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read env config history"
  ON public.env_config_history FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

-- 3. get_env_config: resolve config by env with fallback to 'all'
CREATE OR REPLACE FUNCTION public.get_env_config(_key TEXT, _environment TEXT DEFAULT 'all')
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v JSONB;
  row_public BOOLEAN;
  row_secret BOOLEAN;
  is_admin BOOLEAN;
BEGIN
  -- Exact environment match first
  SELECT value, is_public, is_secret INTO v, row_public, row_secret
  FROM public.site_settings
  WHERE key = _key AND environment = _environment
  LIMIT 1;

  -- Fall back to 'all' scope
  IF v IS NULL AND _environment <> 'all' THEN
    SELECT value, is_public, is_secret INTO v, row_public, row_secret
    FROM public.site_settings
    WHERE key = _key AND environment = 'all'
    LIMIT 1;
  END IF;

  IF v IS NULL THEN
    RETURN NULL;
  END IF;

  is_admin := public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'super_admin'::app_role);

  IF is_admin THEN
    RETURN v;
  END IF;

  IF row_public AND NOT row_secret THEN
    RETURN v;
  END IF;

  RETURN NULL;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_env_config(TEXT, TEXT) TO anon, authenticated;

-- 4. list_env_configs: returns visible keys for env with 'all' fallback overlay
CREATE OR REPLACE FUNCTION public.list_env_configs(_environment TEXT DEFAULT 'all')
RETURNS TABLE(key TEXT, value JSONB, resolved_from TEXT, category TEXT, value_type TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_admin BOOLEAN;
BEGIN
  is_admin := public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'super_admin'::app_role);

  RETURN QUERY
  WITH env_rows AS (
    SELECT s.key, s.value, s.environment, s.category, s.value_type, s.is_public, s.is_secret
    FROM public.site_settings s
    WHERE s.environment = _environment
  ),
  all_rows AS (
    SELECT s.key, s.value, s.environment, s.category, s.value_type, s.is_public, s.is_secret
    FROM public.site_settings s
    WHERE s.environment = 'all'
      AND s.key NOT IN (SELECT er.key FROM env_rows er)
  ),
  merged AS (
    SELECT *, 'env'::text AS resolved_from FROM env_rows
    UNION ALL
    SELECT *, 'all'::text AS resolved_from FROM all_rows
  )
  SELECT m.key, m.value, m.resolved_from, m.category, m.value_type
  FROM merged m
  WHERE is_admin OR (m.is_public AND NOT m.is_secret);
END;
$$;

GRANT EXECUTE ON FUNCTION public.list_env_configs(TEXT) TO anon, authenticated;


-- 1. Extend site_settings with additive columns
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS environment TEXT NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS value_type TEXT NOT NULL DEFAULT 'json',
  ADD COLUMN IF NOT EXISTS is_secret BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS site_settings_category_idx ON public.site_settings(category);
CREATE INDEX IF NOT EXISTS site_settings_environment_idx ON public.site_settings(environment);

-- Tighten public read policy so secret settings are never exposed publicly, even if is_public=true
DROP POLICY IF EXISTS "public read public settings" ON public.site_settings;
CREATE POLICY "public read public settings"
  ON public.site_settings
  FOR SELECT
  USING (
    (is_public = true AND is_secret = false)
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

-- 2. History / audit table
CREATE TABLE IF NOT EXISTS public.site_settings_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  old_version INTEGER,
  new_version INTEGER,
  changed_by UUID,
  change_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS site_settings_history_key_idx ON public.site_settings_history(key);
CREATE INDEX IF NOT EXISTS site_settings_history_created_at_idx ON public.site_settings_history(created_at DESC);

GRANT SELECT ON public.site_settings_history TO authenticated;
GRANT ALL ON public.site_settings_history TO service_role;

ALTER TABLE public.site_settings_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins read settings history"
  ON public.site_settings_history
  FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

-- 3. Trigger: stamp updated_at/updated_by, bump version, write history
CREATE OR REPLACE FUNCTION public.site_settings_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.updated_at := now();
    NEW.updated_by := COALESCE(NEW.updated_by, auth.uid());
    NEW.version := COALESCE(NEW.version, 1);
    INSERT INTO public.site_settings_history(key, old_value, new_value, old_version, new_version, changed_by, change_type)
    VALUES (NEW.key, NULL, NEW.value, NULL, NEW.version, auth.uid(), 'insert');
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
    IF NEW.value IS DISTINCT FROM OLD.value THEN
      NEW.version := COALESCE(OLD.version, 1) + 1;
    END IF;
    INSERT INTO public.site_settings_history(key, old_value, new_value, old_version, new_version, changed_by, change_type)
    VALUES (NEW.key, OLD.value, NEW.value, OLD.version, NEW.version, auth.uid(), 'update');
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO public.site_settings_history(key, old_value, new_value, old_version, new_version, changed_by, change_type)
    VALUES (OLD.key, OLD.value, NULL, OLD.version, NULL, auth.uid(), 'delete');
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS site_settings_audit_trg ON public.site_settings;
CREATE TRIGGER site_settings_audit_trg
  BEFORE INSERT OR UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.site_settings_audit();

DROP TRIGGER IF EXISTS site_settings_audit_del_trg ON public.site_settings;
CREATE TRIGGER site_settings_audit_del_trg
  AFTER DELETE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.site_settings_audit();

-- 4. Helper functions
CREATE OR REPLACE FUNCTION public.get_public_config(_key TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT value
  FROM public.site_settings
  WHERE key = _key
    AND is_public = true
    AND is_secret = false
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_config(_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v JSONB;
  is_admin BOOLEAN;
  row_public BOOLEAN;
  row_secret BOOLEAN;
BEGIN
  SELECT value, is_public, is_secret INTO v, row_public, row_secret
  FROM public.site_settings WHERE key = _key LIMIT 1;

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

GRANT EXECUTE ON FUNCTION public.get_public_config(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_config(TEXT) TO authenticated;

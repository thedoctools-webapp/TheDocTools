
-- Locales
CREATE TABLE public.i18n_locales (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  native_name TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  is_default BOOLEAN NOT NULL DEFAULT false,
  direction TEXT NOT NULL DEFAULT 'ltr' CHECK (direction IN ('ltr','rtl')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.i18n_locales TO anon, authenticated;
GRANT ALL ON public.i18n_locales TO service_role;
ALTER TABLE public.i18n_locales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read enabled locales" ON public.i18n_locales
  FOR SELECT USING (is_enabled = true OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admins manage locales" ON public.i18n_locales
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Namespaces
CREATE TABLE public.i18n_namespaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.i18n_namespaces TO anon, authenticated;
GRANT ALL ON public.i18n_namespaces TO service_role;
ALTER TABLE public.i18n_namespaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read namespaces" ON public.i18n_namespaces FOR SELECT USING (true);
CREATE POLICY "admins manage namespaces" ON public.i18n_namespaces
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Source strings
CREATE TABLE public.i18n_strings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  namespace_id UUID NOT NULL REFERENCES public.i18n_namespaces(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  source_value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (namespace_id, key)
);
GRANT SELECT ON public.i18n_strings TO anon, authenticated;
GRANT ALL ON public.i18n_strings TO service_role;
ALTER TABLE public.i18n_strings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read strings" ON public.i18n_strings FOR SELECT USING (true);
CREATE POLICY "admins manage strings" ON public.i18n_strings
  FOR ALL USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Translations
CREATE TABLE public.i18n_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  string_id UUID NOT NULL REFERENCES public.i18n_strings(id) ON DELETE CASCADE,
  locale_code TEXT NOT NULL REFERENCES public.i18n_locales(code) ON DELETE CASCADE,
  value TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','translated','reviewed')),
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (string_id, locale_code)
);
GRANT SELECT ON public.i18n_translations TO anon, authenticated;
GRANT ALL ON public.i18n_translations TO service_role;
ALTER TABLE public.i18n_translations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read published translations" ON public.i18n_translations
  FOR SELECT USING (status IN ('translated','reviewed') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage translations" ON public.i18n_translations
  FOR ALL USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- updated_at triggers
CREATE TRIGGER trg_i18n_locales_updated BEFORE UPDATE ON public.i18n_locales
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_i18n_namespaces_updated BEFORE UPDATE ON public.i18n_namespaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_i18n_strings_updated BEFORE UPDATE ON public.i18n_strings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_i18n_translations_updated BEFORE UPDATE ON public.i18n_translations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_i18n_translations_lookup ON public.i18n_translations(locale_code, string_id);
CREATE INDEX idx_i18n_strings_namespace ON public.i18n_strings(namespace_id);

-- Seed defaults
INSERT INTO public.i18n_locales (code, name, native_name, is_enabled, is_default, direction) VALUES
  ('en','English','English',true,true,'ltr'),
  ('es','Spanish','Español',true,false,'ltr'),
  ('fr','French','Français',true,false,'ltr'),
  ('de','German','Deutsch',true,false,'ltr'),
  ('ar','Arabic','العربية',false,false,'rtl'),
  ('ja','Japanese','日本語',false,false,'ltr')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.i18n_namespaces (slug, description) VALUES
  ('common','Shared UI strings'),
  ('marketing','Landing and marketing pages'),
  ('tools','Tool-specific copy')
ON CONFLICT (slug) DO NOTHING;

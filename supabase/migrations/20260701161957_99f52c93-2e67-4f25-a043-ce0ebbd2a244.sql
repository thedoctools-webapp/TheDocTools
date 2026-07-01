
-- DOC SPACES
CREATE TABLE public.doc_spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon text,
  sort_order int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.doc_spaces TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doc_spaces TO authenticated;
GRANT ALL ON public.doc_spaces TO service_role;
ALTER TABLE public.doc_spaces ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read doc_spaces" ON public.doc_spaces FOR SELECT
  USING (status = 'published' OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "editors manage doc_spaces" ON public.doc_spaces FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE TRIGGER trg_doc_spaces_updated BEFORE UPDATE ON public.doc_spaces FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- DOC SECTIONS
CREATE TABLE public.doc_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES public.doc_spaces(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  parent_id uuid REFERENCES public.doc_sections(id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(space_id, slug)
);
GRANT SELECT ON public.doc_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doc_sections TO authenticated;
GRANT ALL ON public.doc_sections TO service_role;
ALTER TABLE public.doc_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read doc_sections" ON public.doc_sections FOR SELECT USING (true);
CREATE POLICY "editors manage doc_sections" ON public.doc_sections FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE TRIGGER trg_doc_sections_updated BEFORE UPDATE ON public.doc_sections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- DOC PAGES
CREATE TABLE public.doc_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES public.doc_spaces(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.doc_sections(id) ON DELETE SET NULL,
  slug text NOT NULL,
  title text NOT NULL,
  excerpt text,
  body_mdx text,
  status text NOT NULL DEFAULT 'draft',
  published_at timestamptz,
  sort_order int NOT NULL DEFAULT 0,
  seo_title text,
  seo_description text,
  og_image text,
  toc jsonb NOT NULL DEFAULT '[]'::jsonb,
  reading_time_min int,
  view_count bigint NOT NULL DEFAULT 0,
  helpful_count bigint NOT NULL DEFAULT 0,
  unhelpful_count bigint NOT NULL DEFAULT 0,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(space_id, slug)
);
GRANT SELECT ON public.doc_pages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doc_pages TO authenticated;
GRANT ALL ON public.doc_pages TO service_role;
ALTER TABLE public.doc_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read published doc pages" ON public.doc_pages FOR SELECT
  USING (status = 'published' OR public.has_role(auth.uid(), 'author') OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "editors manage doc pages" ON public.doc_pages FOR ALL
  USING (public.has_role(auth.uid(), 'author') OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'author') OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE INDEX idx_doc_pages_space_status ON public.doc_pages(space_id, status);
CREATE INDEX idx_doc_pages_section ON public.doc_pages(section_id, sort_order);
CREATE TRIGGER trg_doc_pages_updated BEFORE UPDATE ON public.doc_pages FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- DOC PAGE LINKS (cross-references)
CREATE TABLE public.doc_page_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES public.doc_pages(id) ON DELETE CASCADE,
  linked_page_id uuid NOT NULL REFERENCES public.doc_pages(id) ON DELETE CASCADE,
  label text,
  sort_order int NOT NULL DEFAULT 0,
  UNIQUE(page_id, linked_page_id)
);
GRANT SELECT ON public.doc_page_links TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.doc_page_links TO authenticated;
GRANT ALL ON public.doc_page_links TO service_role;
ALTER TABLE public.doc_page_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read doc links" ON public.doc_page_links FOR SELECT USING (true);
CREATE POLICY "editors manage doc links" ON public.doc_page_links FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

-- DOC FEEDBACK
CREATE TABLE public.doc_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES public.doc_pages(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id text,
  helpful boolean NOT NULL,
  comment text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.doc_feedback TO anon;
GRANT SELECT, INSERT ON public.doc_feedback TO authenticated;
GRANT ALL ON public.doc_feedback TO service_role;
ALTER TABLE public.doc_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "anyone submit feedback" ON public.doc_feedback FOR INSERT WITH CHECK (true);
CREATE POLICY "admins read feedback" ON public.doc_feedback FOR SELECT
  USING (public.has_role(auth.uid(), 'moderator') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE INDEX idx_doc_feedback_page ON public.doc_feedback(page_id, created_at DESC);

-- SEO METADATA (per route override)
CREATE TABLE public.seo_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  path text NOT NULL UNIQUE,
  title text,
  description text,
  og_image text,
  canonical_url text,
  robots text NOT NULL DEFAULT 'index,follow',
  jsonld jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.seo_metadata TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_metadata TO authenticated;
GRANT ALL ON public.seo_metadata TO service_role;
ALTER TABLE public.seo_metadata ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read active seo" ON public.seo_metadata FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "editors manage seo" ON public.seo_metadata FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE TRIGGER trg_seo_metadata_updated BEFORE UPDATE ON public.seo_metadata FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- SITE SETTINGS
CREATE TABLE public.site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  description text,
  is_public boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.site_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read public settings" ON public.site_settings FOR SELECT
  USING (is_public = true OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "admins manage settings" ON public.site_settings FOR ALL
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE TRIGGER trg_site_settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default public settings
INSERT INTO public.site_settings (key, value, description, is_public) VALUES
  ('site.name', '"DocTools"'::jsonb, 'Site display name', true),
  ('site.tagline', '"381+ Free Document Tools"'::jsonb, 'Site tagline', true),
  ('site.logo_url', '""'::jsonb, 'Public logo URL', true),
  ('site.contact_email', '"hello@doctools.app"'::jsonb, 'Contact email shown publicly', true),
  ('feature.blog_enabled', 'true'::jsonb, 'Blog feature toggle', true),
  ('feature.docs_enabled', 'true'::jsonb, 'Docs feature toggle', true),
  ('feature.comments_enabled', 'true'::jsonb, 'Comments toggle', true),
  ('feature.ai_enabled', 'false'::jsonb, 'AI tools toggle', true);

-- REDIRECTS
CREATE TABLE public.redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path text NOT NULL UNIQUE,
  to_path text NOT NULL,
  status_code int NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302, 307, 308)),
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  hit_count bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.redirects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.redirects TO authenticated;
GRANT ALL ON public.redirects TO service_role;
ALTER TABLE public.redirects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read active redirects" ON public.redirects FOR SELECT
  USING (is_active = true OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE POLICY "editors manage redirects" ON public.redirects FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));
CREATE INDEX idx_redirects_active ON public.redirects(from_path) WHERE is_active = true;
CREATE TRIGGER trg_redirects_updated BEFORE UPDATE ON public.redirects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

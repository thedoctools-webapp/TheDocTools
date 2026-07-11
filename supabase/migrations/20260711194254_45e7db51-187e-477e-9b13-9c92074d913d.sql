-- ============================================================
-- Volume 3 / Installment 3: Content/CMS
-- ============================================================

-- 0. Extend existing content tables ------------------------------------------
ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS latest_published_revision_no int,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.doc_pages
  ADD COLUMN IF NOT EXISTS latest_published_revision_no int,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.changelog_entries
  ADD COLUMN IF NOT EXISTS latest_published_revision_no int,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

-- 1. cms_pages ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  route text NOT NULL,
  title text NOT NULL,
  subtitle text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','published','archived')),
  latest_published_revision_no int,
  og_image_asset_id uuid,
  seo jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  updated_by uuid,
  published_at timestamptz,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (slug, locale)
);
GRANT SELECT ON public.cms_pages TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cms_pages TO authenticated;
GRANT ALL ON public.cms_pages TO service_role;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cms_pages public read" ON public.cms_pages
  FOR SELECT USING (status = 'published' AND deleted_at IS NULL);
CREATE POLICY "cms_pages editor read" ON public.cms_pages
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "cms_pages editor write" ON public.cms_pages
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "cms_pages editor update" ON public.cms_pages
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "cms_pages admin delete" ON public.cms_pages
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_cms_pages_updated_at BEFORE UPDATE ON public.cms_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE UNIQUE INDEX IF NOT EXISTS cms_pages_route_live_uidx
  ON public.cms_pages(route, locale) WHERE status = 'published' AND deleted_at IS NULL;

-- 2. cms_page_blocks ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_page_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES public.cms_pages(id) ON DELETE CASCADE,
  block_kind text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  updated_by uuid,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cms_page_blocks TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.cms_page_blocks TO authenticated;
GRANT ALL ON public.cms_page_blocks TO service_role;
ALTER TABLE public.cms_page_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cms_page_blocks public read" ON public.cms_page_blocks
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.cms_pages p
    WHERE p.id = page_id AND p.status='published' AND p.deleted_at IS NULL));
CREATE POLICY "cms_page_blocks editor all" ON public.cms_page_blocks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE TRIGGER trg_cms_page_blocks_updated_at BEFORE UPDATE ON public.cms_page_blocks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS cms_page_blocks_page_idx ON public.cms_page_blocks(page_id, sort_order);

-- 3. cms_revisions (unified) -------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type text NOT NULL CHECK (aggregate_type IN ('cms_page','blog_post','doc_page','changelog_entry')),
  aggregate_id uuid NOT NULL,
  revision_no int NOT NULL,
  snapshot jsonb NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (aggregate_type, aggregate_id, revision_no)
);
GRANT SELECT, INSERT, UPDATE ON public.cms_revisions TO authenticated;
GRANT ALL ON public.cms_revisions TO service_role;
ALTER TABLE public.cms_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cms_revisions editor read" ON public.cms_revisions
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "cms_revisions editor write" ON public.cms_revisions
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "cms_revisions editor update" ON public.cms_revisions
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS cms_revisions_agg_idx ON public.cms_revisions(aggregate_type, aggregate_id, revision_no DESC);

-- 4. faqs --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('tool','category','page','global')),
  scope_ref uuid,
  question text NOT NULL,
  answer text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_by uuid,
  updated_by uuid,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.faqs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.faqs TO authenticated;
GRANT ALL ON public.faqs TO service_role;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "faqs public read" ON public.faqs FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "faqs editor all" ON public.faqs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
      OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
           OR public.has_role(auth.uid(),'moderator'));
CREATE INDEX IF NOT EXISTS faqs_scope_ref_idx ON public.faqs(scope, scope_ref) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_faqs_updated_at BEFORE UPDATE ON public.faqs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5. cms_pages_audit_log -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_pages_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('insert','update','delete','publish','unpublish')),
  before jsonb,
  after jsonb,
  actor_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cms_pages_audit_log TO authenticated;
GRANT ALL ON public.cms_pages_audit_log TO service_role;
ALTER TABLE public.cms_pages_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cms_pages_audit_log admin read" ON public.cms_pages_audit_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "cms_pages_audit_log insert" ON public.cms_pages_audit_log
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE INDEX IF NOT EXISTS cms_pages_audit_log_entity_idx ON public.cms_pages_audit_log(entity_id, created_at DESC);
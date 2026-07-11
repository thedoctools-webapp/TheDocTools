-- ============================================================
-- Volume 3 / Installment 2: Tool Catalog
-- ============================================================

-- 1. Extend existing tables ---------------------------------------------------
ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS developer_id uuid,
  ADD COLUMN IF NOT EXISTS pricing_model_id uuid,
  ADD COLUMN IF NOT EXISTS popularity_score numeric(10,4) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

-- 2. developers ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.developers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  website_url text,
  logo_url text,
  bio text,
  verified boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.developers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.developers TO authenticated;
GRANT ALL ON public.developers TO service_role;
ALTER TABLE public.developers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "developers read" ON public.developers FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "developers admin write" ON public.developers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_developers_updated_at BEFORE UPDATE ON public.developers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. pricing_models -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pricing_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL,
  description text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pricing_models TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.pricing_models TO authenticated;
GRANT ALL ON public.pricing_models TO service_role;
ALTER TABLE public.pricing_models ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pricing_models read" ON public.pricing_models FOR SELECT USING (true);
CREATE POLICY "pricing_models admin write" ON public.pricing_models
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_pricing_models_updated_at BEFORE UPDATE ON public.pricing_models
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. tags + tool_tags ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tags TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tags read" ON public.tags FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "tags admin write" ON public.tags
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_tags_updated_at BEFORE UPDATE ON public.tags
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.tool_tags (
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_id, tag_id)
);
GRANT SELECT ON public.tool_tags TO anon, authenticated;
GRANT INSERT, DELETE ON public.tool_tags TO authenticated;
GRANT ALL ON public.tool_tags TO service_role;
ALTER TABLE public.tool_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_tags read" ON public.tool_tags FOR SELECT USING (true);
CREATE POLICY "tool_tags admin write" ON public.tool_tags
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX IF NOT EXISTS tool_tags_tag_id_idx ON public.tool_tags(tag_id);

-- 5. tool_categories (m2m) ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tool_categories (
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tool_id, category_id)
);
GRANT SELECT ON public.tool_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tool_categories TO authenticated;
GRANT ALL ON public.tool_categories TO service_role;
ALTER TABLE public.tool_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tool_categories read" ON public.tool_categories FOR SELECT USING (true);
CREATE POLICY "tool_categories admin write" ON public.tool_categories
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE UNIQUE INDEX IF NOT EXISTS tool_categories_one_primary_uidx
  ON public.tool_categories(tool_id) WHERE is_primary = true;
CREATE INDEX IF NOT EXISTS tool_categories_category_id_idx ON public.tool_categories(category_id);

-- 6. collections + collection_tools ------------------------------------------
CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  curator_id uuid,
  is_public boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.collections TO authenticated;
GRANT SELECT ON public.collections TO anon;
GRANT ALL ON public.collections TO service_role;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collections public read" ON public.collections
  FOR SELECT USING (is_public = true AND deleted_at IS NULL AND published_at IS NOT NULL);
CREATE POLICY "collections owner read" ON public.collections
  FOR SELECT TO authenticated USING (curator_id = auth.uid());
CREATE POLICY "collections owner write" ON public.collections
  FOR ALL TO authenticated
  USING (curator_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (curator_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_collections_updated_at BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.collection_tools (
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  sort_order int NOT NULL DEFAULT 0,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, tool_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.collection_tools TO authenticated;
GRANT SELECT ON public.collection_tools TO anon;
GRANT ALL ON public.collection_tools TO service_role;
ALTER TABLE public.collection_tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "collection_tools public read" ON public.collection_tools
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.collections c WHERE c.id = collection_id
      AND c.is_public = true AND c.deleted_at IS NULL AND c.published_at IS NOT NULL));
CREATE POLICY "collection_tools owner all" ON public.collection_tools
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.collections c WHERE c.id = collection_id
    AND (c.curator_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.collections c WHERE c.id = collection_id
    AND (c.curator_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))));
CREATE INDEX IF NOT EXISTS collection_tools_collection_id_idx ON public.collection_tools(collection_id, sort_order);

-- 7. tools_audit_log ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tools_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  before jsonb,
  after jsonb,
  actor_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.tools_audit_log TO authenticated;
GRANT SELECT ON public.tools_audit_log TO authenticated;
GRANT ALL ON public.tools_audit_log TO service_role;
ALTER TABLE public.tools_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tools_audit_log admin read" ON public.tools_audit_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "tools_audit_log system insert" ON public.tools_audit_log
  FOR INSERT TO authenticated WITH CHECK (true);
CREATE INDEX IF NOT EXISTS tools_audit_log_entity_id_idx ON public.tools_audit_log(entity_id, created_at DESC);

-- 8. Indexes on tools (additive) ---------------------------------------------
CREATE INDEX IF NOT EXISTS tools_developer_id_idx ON public.tools(developer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS tools_pricing_model_id_idx ON public.tools(pricing_model_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS tools_popularity_idx ON public.tools(popularity_score DESC) WHERE deleted_at IS NULL;
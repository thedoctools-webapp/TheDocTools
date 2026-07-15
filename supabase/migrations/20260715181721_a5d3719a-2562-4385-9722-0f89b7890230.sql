
-- =========================================================================
-- WAVE 1 | Dynamic Category Management Platform | foundation schema
-- =========================================================================

-- Enums ------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.taxonomy_kind AS ENUM (
    'tool','content','ai','doc','blog','api','marketplace','internal','system','custom'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_visibility AS ENUM (
    'public','private','organization','team','internal','hidden','beta','experimental','archived'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_status AS ENUM ('draft','published','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_sort_mode AS ENUM (
    'manual','alphabetical','popularity','newest','updated','ai','featured','trending','custom','weighted'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_permission_action AS ENUM ('view','edit','delete','publish');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_permission_effect AS ENUM ('allow','deny');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.category_permission_subject AS ENUM ('role','user','team','organization','tenant');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reusable updated_at helper (idempotent) --------------------------------
CREATE OR REPLACE FUNCTION public.tf_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- =========================================================================
-- 1. taxonomies
-- =========================================================================
CREATE TABLE public.taxonomies (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NULL,
  code              text NOT NULL,
  name              text NOT NULL,
  description       text,
  kind              public.taxonomy_kind NOT NULL DEFAULT 'custom',
  max_depth         int  NOT NULL DEFAULT 8 CHECK (max_depth BETWEEN 1 AND 32),
  allow_multi_parent boolean NOT NULL DEFAULT false,
  slug_prefix       text,
  default_locale    text NOT NULL DEFAULT 'en',
  supported_locales text[] NOT NULL DEFAULT ARRAY['en']::text[],
  settings          jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata_schema   jsonb NOT NULL DEFAULT '{}'::jsonb,
  status            public.category_status NOT NULL DEFAULT 'published',
  is_system         boolean NOT NULL DEFAULT false,
  created_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

GRANT SELECT ON public.taxonomies TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.taxonomies TO authenticated;
GRANT ALL ON public.taxonomies TO service_role;

ALTER TABLE public.taxonomies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Taxonomies public read"
  ON public.taxonomies FOR SELECT
  USING (status = 'published');

CREATE POLICY "Taxonomies admin manage"
  ON public.taxonomies FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER trg_taxonomies_updated_at
  BEFORE UPDATE ON public.taxonomies
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 2. category_nodes
-- =========================================================================
CREATE TABLE public.category_nodes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  taxonomy_id       uuid NOT NULL REFERENCES public.taxonomies(id) ON DELETE CASCADE,
  tenant_id         uuid NULL,
  parent_id         uuid NULL REFERENCES public.category_nodes(id) ON DELETE SET NULL,
  slug              text NOT NULL,
  internal_name     text NOT NULL,
  display_name      text NOT NULL,
  short_description text,
  full_description  text,
  summary           text,
  keywords          text[] NOT NULL DEFAULT ARRAY[]::text[],
  color             text,
  icon_library      text,
  icon              text,
  emoji             text,
  cover_image       text,
  banner_image      text,
  thumbnail         text,
  brand_assets      jsonb NOT NULL DEFAULT '{}'::jsonb,
  depth             int  NOT NULL DEFAULT 0,
  path              text NOT NULL DEFAULT '/',
  sort_order        int  NOT NULL DEFAULT 0,
  sort_mode         public.category_sort_mode NOT NULL DEFAULT 'manual',
  sort_weight       numeric NOT NULL DEFAULT 0,
  visibility        public.category_visibility NOT NULL DEFAULT 'public',
  status            public.category_status NOT NULL DEFAULT 'draft',
  version           int  NOT NULL DEFAULT 1,
  is_system         boolean NOT NULL DEFAULT false,
  is_featured       boolean NOT NULL DEFAULT false,
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
  seo               jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at      timestamptz,
  archived_at       timestamptz,
  deleted_at        timestamptz,
  created_by        uuid,
  updated_by        uuid,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (taxonomy_id, parent_id, slug)
);

CREATE INDEX idx_category_nodes_taxonomy       ON public.category_nodes(taxonomy_id);
CREATE INDEX idx_category_nodes_parent         ON public.category_nodes(parent_id);
CREATE INDEX idx_category_nodes_tenant         ON public.category_nodes(tenant_id);
CREATE INDEX idx_category_nodes_status_vis     ON public.category_nodes(status, visibility) WHERE deleted_at IS NULL;
CREATE INDEX idx_category_nodes_path           ON public.category_nodes(path text_pattern_ops);
CREATE INDEX idx_category_nodes_slug           ON public.category_nodes(taxonomy_id, slug);
CREATE INDEX idx_category_nodes_keywords_gin   ON public.category_nodes USING gin(keywords);
CREATE INDEX idx_category_nodes_metadata_gin   ON public.category_nodes USING gin(metadata jsonb_path_ops);

GRANT SELECT ON public.category_nodes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.category_nodes TO authenticated;
GRANT ALL ON public.category_nodes TO service_role;

ALTER TABLE public.category_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category nodes public read"
  ON public.category_nodes FOR SELECT
  USING (
    deleted_at IS NULL
    AND status = 'published'
    AND visibility = 'public'
  );

CREATE POLICY "Category nodes authenticated read"
  ON public.category_nodes FOR SELECT
  TO authenticated
  USING (deleted_at IS NULL);

CREATE POLICY "Category nodes admin manage"
  ON public.category_nodes FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER trg_category_nodes_updated_at
  BEFORE UPDATE ON public.category_nodes
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 3. category_translations
-- =========================================================================
CREATE TABLE public.category_translations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id       uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  locale            text NOT NULL,
  name              text,
  display_name      text,
  short_description text,
  full_description  text,
  summary           text,
  slug              text,
  meta_title        text,
  meta_description  text,
  keywords          text[] NOT NULL DEFAULT ARRAY[]::text[],
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, locale)
);

CREATE INDEX idx_category_translations_category ON public.category_translations(category_id);
CREATE INDEX idx_category_translations_locale   ON public.category_translations(locale);

GRANT SELECT ON public.category_translations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.category_translations TO authenticated;
GRANT ALL ON public.category_translations TO service_role;

ALTER TABLE public.category_translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category translations public read"
  ON public.category_translations FOR SELECT USING (true);

CREATE POLICY "Category translations admin manage"
  ON public.category_translations FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER trg_category_translations_updated_at
  BEFORE UPDATE ON public.category_translations
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 4. category_closure
-- =========================================================================
CREATE TABLE public.category_closure (
  ancestor_id   uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  descendant_id uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  depth         int  NOT NULL,
  PRIMARY KEY (ancestor_id, descendant_id)
);

CREATE INDEX idx_category_closure_descendant ON public.category_closure(descendant_id);

GRANT SELECT ON public.category_closure TO anon, authenticated;
GRANT ALL   ON public.category_closure TO service_role;

ALTER TABLE public.category_closure ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category closure public read"
  ON public.category_closure FOR SELECT USING (true);

CREATE POLICY "Category closure admin manage"
  ON public.category_closure FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- =========================================================================
-- 5. category_versions
-- =========================================================================
CREATE TABLE public.category_versions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id    uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  version        int  NOT NULL,
  snapshot       jsonb NOT NULL,
  changed_by     uuid,
  change_reason  text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, version)
);

CREATE INDEX idx_category_versions_category ON public.category_versions(category_id, version DESC);

GRANT SELECT, INSERT ON public.category_versions TO authenticated;
GRANT ALL ON public.category_versions TO service_role;

ALTER TABLE public.category_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category versions admin read"
  ON public.category_versions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE POLICY "Category versions admin insert"
  ON public.category_versions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- =========================================================================
-- 6. category_assignments
-- =========================================================================
CREATE TABLE public.category_assignments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id  uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  entity_type  text NOT NULL,
  entity_id    uuid NOT NULL,
  is_primary   boolean NOT NULL DEFAULT false,
  weight       numeric NOT NULL DEFAULT 0,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, entity_type, entity_id)
);

CREATE INDEX idx_category_assignments_entity   ON public.category_assignments(entity_type, entity_id);
CREATE INDEX idx_category_assignments_category ON public.category_assignments(category_id);

GRANT SELECT ON public.category_assignments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.category_assignments TO authenticated;
GRANT ALL ON public.category_assignments TO service_role;

ALTER TABLE public.category_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category assignments public read"
  ON public.category_assignments FOR SELECT USING (true);

CREATE POLICY "Category assignments admin manage"
  ON public.category_assignments FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE TRIGGER trg_category_assignments_updated_at
  BEFORE UPDATE ON public.category_assignments
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 7. category_permissions
-- =========================================================================
CREATE TABLE public.category_permissions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id   uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  subject_type  public.category_permission_subject NOT NULL,
  subject_id    text NOT NULL,
  action        public.category_permission_action NOT NULL,
  effect        public.category_permission_effect NOT NULL DEFAULT 'allow',
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, subject_type, subject_id, action)
);

CREATE INDEX idx_category_permissions_category ON public.category_permissions(category_id);
CREATE INDEX idx_category_permissions_subject  ON public.category_permissions(subject_type, subject_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.category_permissions TO authenticated;
GRANT ALL ON public.category_permissions TO service_role;

ALTER TABLE public.category_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category permissions admin read"
  ON public.category_permissions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

CREATE POLICY "Category permissions admin manage"
  ON public.category_permissions FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_category_permissions_updated_at
  BEFORE UPDATE ON public.category_permissions
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 8. category_analytics_daily
-- =========================================================================
CREATE TABLE public.category_analytics_daily (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id    uuid NOT NULL REFERENCES public.category_nodes(id) ON DELETE CASCADE,
  day            date NOT NULL,
  views          bigint NOT NULL DEFAULT 0,
  impressions    bigint NOT NULL DEFAULT 0,
  clicks         bigint NOT NULL DEFAULT 0,
  ctr            numeric NOT NULL DEFAULT 0,
  ai_uses        bigint NOT NULL DEFAULT 0,
  revenue_cents  bigint NOT NULL DEFAULT 0,
  engagement     numeric NOT NULL DEFAULT 0,
  conversion     numeric NOT NULL DEFAULT 0,
  bounce         numeric NOT NULL DEFAULT 0,
  extra          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, day)
);

CREATE INDEX idx_category_analytics_daily_cat_day ON public.category_analytics_daily(category_id, day DESC);

GRANT SELECT ON public.category_analytics_daily TO anon, authenticated;
GRANT ALL    ON public.category_analytics_daily TO service_role;

ALTER TABLE public.category_analytics_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category analytics public read"
  ON public.category_analytics_daily FOR SELECT USING (true);

CREATE TRIGGER trg_category_analytics_daily_updated_at
  BEFORE UPDATE ON public.category_analytics_daily
  FOR EACH ROW EXECUTE FUNCTION public.tf_set_updated_at();

-- =========================================================================
-- 9. category_events (outbox)
-- =========================================================================
CREATE TABLE public.category_events (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id   uuid REFERENCES public.category_nodes(id) ON DELETE SET NULL,
  taxonomy_id   uuid REFERENCES public.taxonomies(id) ON DELETE SET NULL,
  event         text NOT NULL,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id      uuid,
  delivered_at  timestamptz,
  attempts      int NOT NULL DEFAULT 0,
  last_error    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_category_events_undelivered ON public.category_events(created_at) WHERE delivered_at IS NULL;
CREATE INDEX idx_category_events_category    ON public.category_events(category_id);

GRANT SELECT ON public.category_events TO authenticated;
GRANT ALL    ON public.category_events TO service_role;

ALTER TABLE public.category_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Category events admin read"
  ON public.category_events FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- =========================================================================
-- Hierarchy triggers
-- =========================================================================

-- Compute depth + path from parent, validate max_depth, block circular refs
CREATE OR REPLACE FUNCTION public.tf_category_nodes_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_parent RECORD;
  v_taxonomy RECORD;
  v_cycle boolean;
BEGIN
  SELECT * INTO v_taxonomy FROM public.taxonomies WHERE id = NEW.taxonomy_id;
  IF v_taxonomy IS NULL THEN
    RAISE EXCEPTION 'taxonomy % not found', NEW.taxonomy_id;
  END IF;

  IF NEW.parent_id IS NULL THEN
    NEW.depth := 0;
    NEW.path  := '/' || NEW.slug || '/';
  ELSE
    SELECT id, taxonomy_id, depth, path
      INTO v_parent
      FROM public.category_nodes
      WHERE id = NEW.parent_id;

    IF v_parent IS NULL THEN
      RAISE EXCEPTION 'parent category % not found', NEW.parent_id;
    END IF;

    IF v_parent.taxonomy_id <> NEW.taxonomy_id THEN
      RAISE EXCEPTION 'parent taxonomy mismatch';
    END IF;

    -- Circular reference: on UPDATE, block if new parent is a descendant of NEW.id
    IF TG_OP = 'UPDATE' AND NEW.id IS NOT NULL THEN
      SELECT EXISTS (
        SELECT 1 FROM public.category_closure
        WHERE ancestor_id = NEW.id AND descendant_id = NEW.parent_id
      ) INTO v_cycle;
      IF v_cycle THEN
        RAISE EXCEPTION 'circular category hierarchy detected';
      END IF;
    END IF;

    NEW.depth := v_parent.depth + 1;
    NEW.path  := v_parent.path || NEW.slug || '/';

    IF NEW.depth >= v_taxonomy.max_depth THEN
      RAISE EXCEPTION 'category depth % exceeds taxonomy max_depth %', NEW.depth, v_taxonomy.max_depth;
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'published' AND OLD.status <> 'published' AND NEW.published_at IS NULL THEN
      NEW.published_at := now();
    END IF;
    NEW.version := COALESCE(OLD.version, 1) + 1;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_category_nodes_before_write
  BEFORE INSERT OR UPDATE ON public.category_nodes
  FOR EACH ROW EXECUTE FUNCTION public.tf_category_nodes_before_write();

-- Maintain closure table + version snapshot + outbox event
CREATE OR REPLACE FUNCTION public.tf_category_nodes_after_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- self edge
    INSERT INTO public.category_closure(ancestor_id, descendant_id, depth)
      VALUES (NEW.id, NEW.id, 0)
      ON CONFLICT DO NOTHING;

    IF NEW.parent_id IS NOT NULL THEN
      INSERT INTO public.category_closure(ancestor_id, descendant_id, depth)
      SELECT c.ancestor_id, NEW.id, c.depth + 1
      FROM public.category_closure c
      WHERE c.descendant_id = NEW.parent_id
      ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO public.category_versions(category_id, version, snapshot, changed_by, change_reason)
      VALUES (NEW.id, NEW.version, to_jsonb(NEW), NEW.created_by, 'created');

    INSERT INTO public.category_events(category_id, taxonomy_id, event, payload, actor_id)
      VALUES (NEW.id, NEW.taxonomy_id, 'CategoryCreated', to_jsonb(NEW), NEW.created_by);

  ELSIF TG_OP = 'UPDATE' THEN
    -- Reparent: rebuild closure for the moved subtree
    IF OLD.parent_id IS DISTINCT FROM NEW.parent_id THEN
      DELETE FROM public.category_closure
      WHERE descendant_id IN (
        SELECT descendant_id FROM public.category_closure WHERE ancestor_id = NEW.id
      )
      AND ancestor_id NOT IN (
        SELECT descendant_id FROM public.category_closure WHERE ancestor_id = NEW.id
      );

      INSERT INTO public.category_closure(ancestor_id, descendant_id, depth)
      SELECT super.ancestor_id, sub.descendant_id, super.depth + sub.depth + 1
      FROM public.category_closure super
      CROSS JOIN public.category_closure sub
      WHERE super.descendant_id = NEW.parent_id
        AND sub.ancestor_id = NEW.id
      ON CONFLICT DO NOTHING;

      INSERT INTO public.category_events(category_id, taxonomy_id, event, payload, actor_id)
        VALUES (NEW.id, NEW.taxonomy_id, 'CategoryMoved',
                jsonb_build_object('from', OLD.parent_id, 'to', NEW.parent_id),
                NEW.updated_by);
    END IF;

    INSERT INTO public.category_versions(category_id, version, snapshot, changed_by, change_reason)
      VALUES (NEW.id, NEW.version, to_jsonb(NEW), NEW.updated_by, 'updated');

    INSERT INTO public.category_events(category_id, taxonomy_id, event, payload, actor_id)
      VALUES (
        NEW.id, NEW.taxonomy_id,
        CASE
          WHEN OLD.status <> 'published' AND NEW.status = 'published' THEN 'CategoryPublished'
          WHEN OLD.visibility <> NEW.visibility THEN 'VisibilityChanged'
          WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN 'CategoryDeleted'
          ELSE 'CategoryUpdated'
        END,
        jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW)),
        NEW.updated_by
      );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_category_nodes_after_write
  AFTER INSERT OR UPDATE ON public.category_nodes
  FOR EACH ROW EXECUTE FUNCTION public.tf_category_nodes_after_write();

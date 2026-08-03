-- ============ Phase 9 | Enterprise SEO Engine ============

CREATE OR REPLACE FUNCTION public.seo_is_editor()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'editor')
      OR public.has_role(auth.uid(), 'manager')
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin');
$$;
REVOKE ALL ON FUNCTION public.seo_is_editor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seo_is_editor() TO anon, authenticated, service_role;

-- ---------- templates ----------
CREATE TABLE public.seo_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  content_type text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  title_template text NOT NULL,
  description_template text NOT NULL,
  keywords_template text[] NOT NULL DEFAULT '{}',
  robots text NOT NULL DEFAULT 'index,follow',
  og_type text NOT NULL DEFAULT 'website',
  changefreq text,
  priority numeric(2,1) NOT NULL DEFAULT 0.5,
  is_active boolean NOT NULL DEFAULT true,
  version int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (content_type, locale, tenant_id)
);
GRANT SELECT ON public.seo_templates TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_templates TO authenticated;
GRANT ALL ON public.seo_templates TO service_role;
ALTER TABLE public.seo_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_templates read" ON public.seo_templates FOR SELECT
  USING (deleted_at IS NULL AND (is_active OR public.seo_is_editor()));
CREATE POLICY "seo_templates manage" ON public.seo_templates FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_templates_updated BEFORE UPDATE ON public.seo_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- documents (central per-entity SEO config) ----------
CREATE TABLE public.seo_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  content_type text NOT NULL,
  entity_id text NOT NULL,
  path text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  title text,
  description text,
  keywords text[] NOT NULL DEFAULT '{}',
  canonical_path text,
  robots text NOT NULL DEFAULT 'index,follow',
  robots_extras jsonb NOT NULL DEFAULT '{}'::jsonb,
  og jsonb NOT NULL DEFAULT '{}'::jsonb,
  twitter jsonb NOT NULL DEFAULT '{}'::jsonb,
  jsonld jsonb,
  entity_ids text[] NOT NULL DEFAULT '{}',
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  indexable boolean NOT NULL DEFAULT true,
  lastmod timestamptz,
  health_score int,
  health_issues jsonb NOT NULL DEFAULT '[]'::jsonb,
  version int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (path, locale, tenant_id),
  UNIQUE (content_type, entity_id, locale, tenant_id)
);
CREATE INDEX idx_seo_documents_type ON public.seo_documents (content_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_seo_documents_indexable ON public.seo_documents (indexable, lastmod DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_seo_documents_entity_ids ON public.seo_documents USING gin (entity_ids);
CREATE INDEX idx_seo_documents_fts ON public.seo_documents
  USING gin (to_tsvector('english', coalesce(title,'') || ' ' || coalesce(description,'')));
GRANT SELECT ON public.seo_documents TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_documents TO authenticated;
GRANT ALL ON public.seo_documents TO service_role;
ALTER TABLE public.seo_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_documents read" ON public.seo_documents FOR SELECT
  USING (deleted_at IS NULL);
CREATE POLICY "seo_documents manage" ON public.seo_documents FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_documents_updated BEFORE UPDATE ON public.seo_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- canonicals ----------
CREATE TABLE public.seo_canonicals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  path text NOT NULL,
  canonical_path text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (path, tenant_id),
  CHECK (path <> canonical_path)
);
GRANT SELECT ON public.seo_canonicals TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_canonicals TO authenticated;
GRANT ALL ON public.seo_canonicals TO service_role;
ALTER TABLE public.seo_canonicals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_canonicals read" ON public.seo_canonicals FOR SELECT USING (true);
CREATE POLICY "seo_canonicals manage" ON public.seo_canonicals FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_canonicals_updated BEFORE UPDATE ON public.seo_canonicals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- redirects ----------
CREATE TABLE public.seo_redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  source_path text NOT NULL,
  target_path text NOT NULL,
  status_code int NOT NULL DEFAULT 301 CHECK (status_code IN (301,302,307,308)),
  reason text,
  is_active boolean NOT NULL DEFAULT true,
  hit_count bigint NOT NULL DEFAULT 0,
  last_hit_at timestamptz,
  expires_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_path, tenant_id),
  CHECK (source_path <> target_path)
);
GRANT SELECT ON public.seo_redirects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_redirects TO authenticated;
GRANT ALL ON public.seo_redirects TO service_role;
ALTER TABLE public.seo_redirects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_redirects read" ON public.seo_redirects FOR SELECT
  USING (is_active OR public.seo_is_editor());
CREATE POLICY "seo_redirects manage" ON public.seo_redirects FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_redirects_updated BEFORE UPDATE ON public.seo_redirects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- entities + knowledge graph ----------
CREATE TABLE public.seo_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  kind text NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  url text,
  same_as text[] NOT NULL DEFAULT '{}',
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (slug, tenant_id)
);
CREATE INDEX idx_seo_entities_kind ON public.seo_entities (kind) WHERE deleted_at IS NULL;
GRANT SELECT ON public.seo_entities TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_entities TO authenticated;
GRANT ALL ON public.seo_entities TO service_role;
ALTER TABLE public.seo_entities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_entities read" ON public.seo_entities FOR SELECT
  USING (deleted_at IS NULL AND (is_active OR public.seo_is_editor()));
CREATE POLICY "seo_entities manage" ON public.seo_entities FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_entities_updated BEFORE UPDATE ON public.seo_entities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.seo_entity_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  from_entity uuid NOT NULL REFERENCES public.seo_entities(id) ON DELETE CASCADE,
  relation text NOT NULL,
  to_entity uuid NOT NULL REFERENCES public.seo_entities(id) ON DELETE CASCADE,
  weight numeric(4,3) NOT NULL DEFAULT 1.0,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_entity, relation, to_entity),
  CHECK (from_entity <> to_entity)
);
CREATE INDEX idx_seo_relations_to ON public.seo_entity_relations (to_entity, relation);
GRANT SELECT ON public.seo_entity_relations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_entity_relations TO authenticated;
GRANT ALL ON public.seo_entity_relations TO service_role;
ALTER TABLE public.seo_entity_relations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_relations read" ON public.seo_entity_relations FOR SELECT USING (true);
CREATE POLICY "seo_relations manage" ON public.seo_entity_relations FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());

-- ---------- internal links ----------
CREATE TABLE public.seo_internal_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  from_path text NOT NULL,
  to_path text NOT NULL,
  anchor text NOT NULL,
  kind text NOT NULL DEFAULT 'related',
  score numeric(4,3) NOT NULL DEFAULT 0.5,
  is_auto boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_path, to_path, kind, tenant_id),
  CHECK (from_path <> to_path)
);
CREATE INDEX idx_seo_links_from ON public.seo_internal_links (from_path, score DESC);
GRANT SELECT ON public.seo_internal_links TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_internal_links TO authenticated;
GRANT ALL ON public.seo_internal_links TO service_role;
ALTER TABLE public.seo_internal_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_links read" ON public.seo_internal_links FOR SELECT
  USING (is_published OR public.seo_is_editor());
CREATE POLICY "seo_links manage" ON public.seo_internal_links FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_links_updated BEFORE UPDATE ON public.seo_internal_links
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- semantic content chunks ----------
CREATE TABLE public.seo_content_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  document_id uuid REFERENCES public.seo_documents(id) ON DELETE CASCADE,
  content_type text NOT NULL,
  entity_id text,
  url text NOT NULL,
  canonical_url text,
  heading_path text[] NOT NULL DEFAULT '{}',
  chunk_index int NOT NULL DEFAULT 0,
  chunk_kind text NOT NULL DEFAULT 'prose',
  content text NOT NULL,
  entity_ids text[] NOT NULL DEFAULT '{}',
  token_count int,
  content_hash text NOT NULL,
  content_version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, chunk_index)
);
CREATE INDEX idx_seo_chunks_hash ON public.seo_content_chunks (content_hash);
CREATE INDEX idx_seo_chunks_fts ON public.seo_content_chunks USING gin (to_tsvector('english', content));
GRANT SELECT ON public.seo_content_chunks TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_content_chunks TO authenticated;
GRANT ALL ON public.seo_content_chunks TO service_role;
ALTER TABLE public.seo_content_chunks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_chunks read" ON public.seo_content_chunks FOR SELECT USING (true);
CREATE POLICY "seo_chunks manage" ON public.seo_content_chunks FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());

-- ---------- audits + issues ----------
CREATE TABLE public.seo_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  scope text NOT NULL DEFAULT 'site',
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed')),
  score int,
  pages_scanned int NOT NULL DEFAULT 0,
  issues_found int NOT NULL DEFAULT 0,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_audits TO authenticated;
GRANT ALL ON public.seo_audits TO service_role;
ALTER TABLE public.seo_audits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_audits read" ON public.seo_audits FOR SELECT
  USING (public.seo_is_editor());
CREATE POLICY "seo_audits manage" ON public.seo_audits FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());

CREATE TABLE public.seo_issues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  audit_id uuid REFERENCES public.seo_audits(id) ON DELETE CASCADE,
  path text,
  content_type text,
  code text NOT NULL,
  severity text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info','warning','error','critical')),
  message text NOT NULL,
  recommendation text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','ignored','resolved')),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_seo_issues_open ON public.seo_issues (status, severity, created_at DESC);
CREATE INDEX idx_seo_issues_code ON public.seo_issues (code);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_issues TO authenticated;
GRANT ALL ON public.seo_issues TO service_role;
ALTER TABLE public.seo_issues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_issues read" ON public.seo_issues FOR SELECT
  USING (public.seo_is_editor());
CREATE POLICY "seo_issues manage" ON public.seo_issues FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());

-- ---------- sitemap partitions ----------
CREATE TABLE public.seo_sitemap_partitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  content_type text,
  part_index int NOT NULL DEFAULT 1,
  url_count int NOT NULL DEFAULT 0,
  lastmod timestamptz,
  xml text,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (name, tenant_id)
);
GRANT SELECT ON public.seo_sitemap_partitions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_sitemap_partitions TO authenticated;
GRANT ALL ON public.seo_sitemap_partitions TO service_role;
ALTER TABLE public.seo_sitemap_partitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_sitemaps read" ON public.seo_sitemap_partitions FOR SELECT USING (true);
CREATE POLICY "seo_sitemaps manage" ON public.seo_sitemap_partitions FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());

-- ---------- robots rules ----------
CREATE TABLE public.seo_robots_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  environment text NOT NULL DEFAULT 'production' CHECK (environment IN ('production','preview','staging','development')),
  user_agent text NOT NULL DEFAULT '*',
  directive text NOT NULL CHECK (directive IN ('Allow','Disallow','Crawl-delay','Sitemap')),
  value text NOT NULL,
  sort_order int NOT NULL DEFAULT 100,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_seo_robots_env ON public.seo_robots_rules (environment, sort_order);
GRANT SELECT ON public.seo_robots_rules TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_robots_rules TO authenticated;
GRANT ALL ON public.seo_robots_rules TO service_role;
ALTER TABLE public.seo_robots_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seo_robots read" ON public.seo_robots_rules FOR SELECT
  USING (is_active OR public.seo_is_editor());
CREATE POLICY "seo_robots manage" ON public.seo_robots_rules FOR ALL
  USING (public.seo_is_editor()) WITH CHECK (public.seo_is_editor());
CREATE TRIGGER trg_seo_robots_updated BEFORE UPDATE ON public.seo_robots_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------- events ----------
CREATE OR REPLACE FUNCTION public.seo_emit_document_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_outbox('seo.metadata.updated',
      jsonb_build_object('id', NEW.id, 'path', NEW.path, 'content_type', NEW.content_type, 'op', 'insert'),
      'seo_document', NEW.id::text);
  ELSE
    IF COALESCE(NEW.canonical_path,'') <> COALESCE(OLD.canonical_path,'') THEN
      PERFORM public.enqueue_outbox('seo.canonical.changed',
        jsonb_build_object('id', NEW.id, 'path', NEW.path, 'from', OLD.canonical_path, 'to', NEW.canonical_path),
        'seo_document', NEW.id::text);
    END IF;
    IF NEW.jsonld IS DISTINCT FROM OLD.jsonld THEN
      PERFORM public.enqueue_outbox('seo.structured_data.updated',
        jsonb_build_object('id', NEW.id, 'path', NEW.path), 'seo_document', NEW.id::text);
    END IF;
    PERFORM public.enqueue_outbox('seo.metadata.updated',
      jsonb_build_object('id', NEW.id, 'path', NEW.path, 'content_type', NEW.content_type, 'op', 'update'),
      'seo_document', NEW.id::text);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_seo_documents_events AFTER INSERT OR UPDATE ON public.seo_documents
  FOR EACH ROW EXECUTE FUNCTION public.seo_emit_document_event();

CREATE OR REPLACE FUNCTION public.seo_emit_redirect_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM public.enqueue_outbox('seo.redirect.created',
      jsonb_build_object('id', NEW.id, 'source', NEW.source_path, 'target', NEW.target_path, 'status', NEW.status_code),
      'seo_redirect', NEW.id::text);
    RETURN NEW;
  END IF;
  PERFORM public.enqueue_outbox('seo.redirect.removed',
    jsonb_build_object('id', OLD.id, 'source', OLD.source_path), 'seo_redirect', OLD.id::text);
  RETURN OLD;
END;
$$;
CREATE TRIGGER trg_seo_redirects_events AFTER INSERT OR DELETE ON public.seo_redirects
  FOR EACH ROW EXECUTE FUNCTION public.seo_emit_redirect_event();

CREATE OR REPLACE FUNCTION public.seo_emit_entity_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_outbox(
    CASE WHEN TG_OP = 'INSERT' THEN 'seo.entity.created' ELSE 'seo.entity.updated' END,
    jsonb_build_object('id', NEW.id, 'slug', NEW.slug, 'kind', NEW.kind),
    'seo_entity', NEW.id::text);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_seo_entities_events AFTER INSERT OR UPDATE ON public.seo_entities
  FOR EACH ROW EXECUTE FUNCTION public.seo_emit_entity_event();

CREATE OR REPLACE FUNCTION public.seo_emit_relation_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.enqueue_outbox('seo.entity_relationship.created',
    jsonb_build_object('id', NEW.id, 'from', NEW.from_entity, 'relation', NEW.relation, 'to', NEW.to_entity),
    'seo_entity_relation', NEW.id::text);
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_seo_relations_events AFTER INSERT ON public.seo_entity_relations
  FOR EACH ROW EXECUTE FUNCTION public.seo_emit_relation_event();

-- ---------- redirect resolution (loop + chain safe) ----------
CREATE OR REPLACE FUNCTION public.seo_resolve_redirect(_path text)
RETURNS TABLE (target_path text, status_code int, hops int)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  cur text := _path;
  nxt record;
  n int := 0;
  code int := 301;
BEGIN
  LOOP
    SELECT r.target_path, r.status_code INTO nxt
    FROM public.seo_redirects r
    WHERE r.source_path = cur
      AND r.is_active
      AND (r.expires_at IS NULL OR r.expires_at > now())
    LIMIT 1;
    EXIT WHEN nxt IS NULL;
    n := n + 1;
    code := nxt.status_code;
    cur := nxt.target_path;
    nxt := NULL;
    EXIT WHEN n >= 5 OR cur = _path;
  END LOOP;
  IF n = 0 THEN RETURN; END IF;
  RETURN QUERY SELECT cur, code, n;
END;
$$;
GRANT EXECUTE ON FUNCTION public.seo_resolve_redirect(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.seo_count_redirect_hit(_source text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.seo_redirects
     SET hit_count = hit_count + 1, last_hit_at = now()
   WHERE source_path = _source;
$$;
GRANT EXECUTE ON FUNCTION public.seo_count_redirect_hit(text) TO anon, authenticated, service_role;

-- ---------- health score ----------
CREATE OR REPLACE FUNCTION public.seo_health_snapshot()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  total int; missing_title int; missing_desc int; dup_title int; dup_desc int;
  missing_canonical int; missing_schema int; noindexed int; thin int; open_issues int;
  penalty numeric := 0;
BEGIN
  SELECT count(*) INTO total FROM public.seo_documents WHERE deleted_at IS NULL;
  IF total = 0 THEN RETURN jsonb_build_object('score', 100, 'pages', 0); END IF;
  SELECT count(*) INTO missing_title FROM public.seo_documents WHERE deleted_at IS NULL AND (title IS NULL OR length(title) < 10);
  SELECT count(*) INTO missing_desc FROM public.seo_documents WHERE deleted_at IS NULL AND (description IS NULL OR length(description) < 50);
  SELECT count(*) INTO missing_canonical FROM public.seo_documents WHERE deleted_at IS NULL AND canonical_path IS NULL;
  SELECT count(*) INTO missing_schema FROM public.seo_documents WHERE deleted_at IS NULL AND jsonld IS NULL;
  SELECT count(*) INTO noindexed FROM public.seo_documents WHERE deleted_at IS NULL AND indexable = false;
  SELECT count(*) INTO thin FROM public.seo_documents d WHERE d.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM public.seo_content_chunks c WHERE c.document_id = d.id);
  SELECT coalesce(sum(c), 0) INTO dup_title FROM (
    SELECT count(*) - 1 AS c FROM public.seo_documents WHERE deleted_at IS NULL AND title IS NOT NULL
    GROUP BY title, locale HAVING count(*) > 1) t;
  SELECT coalesce(sum(c), 0) INTO dup_desc FROM (
    SELECT count(*) - 1 AS c FROM public.seo_documents WHERE deleted_at IS NULL AND description IS NOT NULL
    GROUP BY description, locale HAVING count(*) > 1) t;
  SELECT count(*) INTO open_issues FROM public.seo_issues WHERE status = 'open';

  penalty := (missing_title * 3.0 + missing_desc * 2.0 + dup_title * 2.0 + dup_desc * 1.0
              + missing_canonical * 1.0 + missing_schema * 1.0 + thin * 0.5) / total * 10;

  RETURN jsonb_build_object(
    'score', greatest(0, least(100, round(100 - penalty))),
    'pages', total,
    'missing_title', missing_title,
    'missing_description', missing_desc,
    'duplicate_titles', dup_title,
    'duplicate_descriptions', dup_desc,
    'missing_canonical', missing_canonical,
    'missing_structured_data', missing_schema,
    'noindex_pages', noindexed,
    'thin_pages', thin,
    'open_issues', open_issues
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.seo_health_snapshot() TO authenticated, service_role;

-- ---------- seed templates + robots ----------
INSERT INTO public.seo_templates (content_type, title_template, description_template, robots, og_type, changefreq, priority) VALUES
  ('tool', '{name} Online | Free {category} Tool | TheDocTools', '{name}: {summary} Runs in your browser. No upload, no signup.', 'index,follow', 'website', 'weekly', 0.8),
  ('category', '{name} Tools | TheDocTools', 'Browse every {name} tool on TheDocTools. Runs in your browser. No upload, no signup.', 'index,follow', 'website', 'weekly', 0.7),
  ('blog', '{title} | TheDocTools', '{excerpt}', 'index,follow', 'article', 'monthly', 0.6),
  ('doc', '{title} | TheDocTools Documentation', '{excerpt}', 'index,follow', 'article', 'monthly', 0.6),
  ('tutorial', '{title} | TheDocTools Tutorials', 'Step-by-step: {excerpt}', 'index,follow', 'article', 'monthly', 0.6),
  ('faq', '{title} | TheDocTools FAQ', '{excerpt}', 'index,follow', 'website', 'monthly', 0.5),
  ('page', '{title} | TheDocTools', '{excerpt}', 'index,follow', 'website', 'monthly', 0.5),
  ('landing', '{title} | TheDocTools', '{excerpt}', 'index,follow', 'website', 'weekly', 0.9),
  ('product', '{name} | TheDocTools', '{summary}', 'index,follow', 'product', 'weekly', 0.8)
ON CONFLICT DO NOTHING;

INSERT INTO public.seo_robots_rules (environment, user_agent, directive, value, sort_order) VALUES
  ('production', '*', 'Allow', '/', 10),
  ('production', '*', 'Disallow', '/admin', 20),
  ('production', '*', 'Disallow', '/api/', 30),
  ('production', '*', 'Sitemap', 'https://thedoctools.lovable.app/sitemap.xml', 900),
  ('preview', '*', 'Disallow', '/', 10),
  ('staging', '*', 'Disallow', '/', 10),
  ('development', '*', 'Disallow', '/', 10)
ON CONFLICT DO NOTHING;
CREATE TYPE public.search_doc_kind AS ENUM ('tool','blog_post','doc_page','changelog_entry','collection','developer');

CREATE TABLE public.search_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind public.search_doc_kind NOT NULL,
  source_id uuid NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  title text NOT NULL,
  subtitle text,
  body text,
  tags text[] NOT NULL DEFAULT '{}',
  categories text[] NOT NULL DEFAULT '{}',
  facets jsonb NOT NULL DEFAULT '{}'::jsonb,
  popularity_score numeric(10,4) NOT NULL DEFAULT 0,
  published_at timestamptz,
  tsv tsvector,
  version bigint NOT NULL DEFAULT 1,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, source_id, locale)
);
GRANT SELECT ON public.search_documents TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.search_documents TO authenticated;
GRANT ALL ON public.search_documents TO service_role;
ALTER TABLE public.search_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_documents read" ON public.search_documents FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "search_documents admin write" ON public.search_documents FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE OR REPLACE FUNCTION public.search_documents_tsv_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.tsv :=
    setweight(to_tsvector('simple', coalesce(NEW.title,'')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.subtitle,'')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(NEW.tags,' '),'')), 'C') ||
    setweight(to_tsvector('simple', coalesce(NEW.body,'')), 'D');
  RETURN NEW;
END $$;

CREATE TRIGGER trg_search_documents_tsv BEFORE INSERT OR UPDATE ON public.search_documents
  FOR EACH ROW EXECUTE FUNCTION public.search_documents_tsv_update();
CREATE TRIGGER trg_search_documents_updated_at BEFORE UPDATE ON public.search_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX search_documents_tsv_gin ON public.search_documents USING GIN(tsv);
CREATE INDEX search_documents_kind_pub_idx ON public.search_documents(kind, published_at DESC);
CREATE INDEX search_documents_popularity_idx ON public.search_documents(popularity_score DESC) WHERE deleted_at IS NULL;
CREATE INDEX search_documents_tags_gin ON public.search_documents USING GIN(tags);
CREATE INDEX search_documents_categories_gin ON public.search_documents USING GIN(categories);
CREATE INDEX search_documents_facets_gin ON public.search_documents USING GIN(facets jsonb_path_ops);

CREATE TABLE public.search_synonyms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  term text NOT NULL,
  expansion text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (term, locale)
);
GRANT SELECT ON public.search_synonyms TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.search_synonyms TO authenticated;
GRANT ALL ON public.search_synonyms TO service_role;
ALTER TABLE public.search_synonyms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_synonyms read" ON public.search_synonyms FOR SELECT USING (true);
CREATE POLICY "search_synonyms admin write" ON public.search_synonyms FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.search_stopwords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  UNIQUE (word, locale)
);
GRANT SELECT ON public.search_stopwords TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.search_stopwords TO authenticated;
GRANT ALL ON public.search_stopwords TO service_role;
ALTER TABLE public.search_stopwords ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_stopwords read" ON public.search_stopwords FOR SELECT USING (true);
CREATE POLICY "search_stopwords admin write" ON public.search_stopwords FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TABLE public.search_query_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query_hash text NOT NULL,
  query_text text,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  results_count int NOT NULL DEFAULT 0,
  session_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.search_query_log TO anon, authenticated;
GRANT SELECT, DELETE ON public.search_query_log TO authenticated;
GRANT ALL ON public.search_query_log TO service_role;
ALTER TABLE public.search_query_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_query_log insert" ON public.search_query_log FOR INSERT WITH CHECK (true);
CREATE POLICY "search_query_log admin read" ON public.search_query_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX search_query_log_created_idx ON public.search_query_log(created_at DESC);
CREATE INDEX search_query_log_hash_idx ON public.search_query_log(query_hash);

CREATE TABLE public.search_click_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query_hash text NOT NULL,
  document_id uuid NOT NULL,
  position int NOT NULL,
  session_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.search_click_log TO anon, authenticated;
GRANT SELECT, DELETE ON public.search_click_log TO authenticated;
GRANT ALL ON public.search_click_log TO service_role;
ALTER TABLE public.search_click_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_click_log insert" ON public.search_click_log FOR INSERT WITH CHECK (true);
CREATE POLICY "search_click_log admin read" ON public.search_click_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX search_click_log_query_hash_idx ON public.search_click_log(query_hash);

CREATE TABLE public.search_reindex_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL,
  watermark_from timestamptz,
  watermark_to timestamptz,
  rows_processed bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'running',
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
GRANT SELECT ON public.search_reindex_jobs TO authenticated;
GRANT ALL ON public.search_reindex_jobs TO service_role;
ALTER TABLE public.search_reindex_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "search_reindex_jobs admin read" ON public.search_reindex_jobs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
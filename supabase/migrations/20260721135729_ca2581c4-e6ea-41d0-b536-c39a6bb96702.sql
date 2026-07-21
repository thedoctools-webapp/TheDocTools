
-- Phase 15 | Search RPC with ranking, synonyms, facets
CREATE OR REPLACE FUNCTION public.search_query(
  _q text,
  _kind text DEFAULT NULL,
  _limit int DEFAULT 20,
  _offset int DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  kind text,
  title text,
  slug text,
  excerpt text,
  url text,
  score real,
  popularity real,
  tags text[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  expanded text := coalesce(_q, '');
  syn record;
BEGIN
  -- Expand with synonyms (OR-join)
  FOR syn IN
    SELECT DISTINCT unnest(synonyms) AS s
    FROM public.search_synonyms
    WHERE lower(term) = lower(_q)
  LOOP
    expanded := expanded || ' ' || syn.s;
  END LOOP;

  RETURN QUERY
  SELECT
    d.id,
    d.kind::text,
    d.title,
    d.slug,
    COALESCE(left(d.body, 240), '') AS excerpt,
    d.url,
    (ts_rank(d.tsv, websearch_to_tsquery('english', expanded))
      + COALESCE(d.popularity_score, 0) * 0.1
      + similarity(d.title, _q) * 0.5
    )::real AS score,
    COALESCE(d.popularity_score, 0)::real AS popularity,
    d.tags
  FROM public.search_documents d
  WHERE d.deleted_at IS NULL
    AND (_kind IS NULL OR d.kind::text = _kind)
    AND (
      d.tsv @@ websearch_to_tsquery('english', expanded)
      OR d.title % _q
    )
  ORDER BY score DESC NULLS LAST
  LIMIT LEAST(_limit, 100) OFFSET GREATEST(_offset, 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_query(text, text, int, int) TO anon, authenticated, service_role;

-- Log query helper
CREATE OR REPLACE FUNCTION public.log_search_query(_q text, _results int, _session text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _id uuid;
BEGIN
  INSERT INTO public.search_query_log (query, results_count, session_id, user_id)
  VALUES (_q, _results, _session, auth.uid())
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_search_query(text, int, text) TO anon, authenticated, service_role;


-- Enable trigram if not present (search fuzzy fallback)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Composite index for trending queries
CREATE INDEX IF NOT EXISTS search_query_log_hash_created_idx
  ON public.search_query_log (query_hash, created_at DESC);

-- Trigram index on titles for fuzzy fallback
CREATE INDEX IF NOT EXISTS search_documents_title_trgm_idx
  ON public.search_documents USING gin (title gin_trgm_ops)
  WHERE deleted_at IS NULL;

-- Logging helpers (SECURITY DEFINER for controlled writes)
CREATE OR REPLACE FUNCTION public.log_search_query(
  _query_hash text,
  _query_text text DEFAULT NULL,
  _filters jsonb DEFAULT '{}'::jsonb,
  _results_count integer DEFAULT 0,
  _session_hash text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  IF _query_hash IS NULL OR length(_query_hash) = 0 OR length(_query_hash) > 128 THEN
    RAISE EXCEPTION 'invalid_query_hash';
  END IF;
  INSERT INTO public.search_query_log (query_hash, query_text, filters, results_count, session_hash)
  VALUES (
    _query_hash,
    LEFT(COALESCE(_query_text, ''), 512),
    COALESCE(_filters, '{}'::jsonb),
    GREATEST(0, COALESCE(_results_count, 0)),
    LEFT(COALESCE(_session_hash, ''), 128)
  )
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.log_search_click(
  _query_hash text,
  _document_id uuid,
  _position integer,
  _session_hash text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  IF _query_hash IS NULL OR _document_id IS NULL OR _position IS NULL OR _position < 0 THEN
    RAISE EXCEPTION 'invalid_click_args';
  END IF;
  INSERT INTO public.search_click_log (query_hash, document_id, position, session_hash)
  VALUES (_query_hash, _document_id, _position, LEFT(COALESCE(_session_hash, ''), 128))
  RETURNING id INTO _id;

  -- Bump popularity for the clicked document (decayed weighting by position)
  UPDATE public.search_documents
     SET popularity_score = popularity_score + GREATEST(0.1, 1.0 / (1 + _position)),
         updated_at = now()
   WHERE id = _document_id AND deleted_at IS NULL;

  RETURN _id;
END $$;

-- Admin analytics: trending queries
CREATE OR REPLACE FUNCTION public.top_search_queries(
  _since timestamptz DEFAULT (now() - interval '7 days'),
  _limit integer DEFAULT 50
) RETURNS TABLE (
  query_hash text,
  sample_text text,
  searches bigint,
  avg_results numeric,
  zero_result_ratio numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  SELECT
    q.query_hash,
    (array_agg(q.query_text ORDER BY q.created_at DESC))[1] AS sample_text,
    count(*) AS searches,
    avg(q.results_count)::numeric AS avg_results,
    (count(*) FILTER (WHERE q.results_count = 0))::numeric / NULLIF(count(*), 0) AS zero_result_ratio
  FROM public.search_query_log q
  WHERE q.created_at >= _since
  GROUP BY q.query_hash
  ORDER BY searches DESC
  LIMIT LEAST(_limit, 500);
END $$;

-- Admin analytics: click-through rate per query
CREATE OR REPLACE FUNCTION public.search_ctr(
  _since timestamptz DEFAULT (now() - interval '7 days'),
  _limit integer DEFAULT 50
) RETURNS TABLE (
  query_hash text,
  searches bigint,
  clicks bigint,
  ctr numeric
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN QUERY
  WITH s AS (
    SELECT query_hash, count(*) AS n FROM public.search_query_log
    WHERE created_at >= _since GROUP BY query_hash
  ),
  c AS (
    SELECT query_hash, count(*) AS n FROM public.search_click_log
    WHERE created_at >= _since GROUP BY query_hash
  )
  SELECT s.query_hash,
         s.n AS searches,
         COALESCE(c.n, 0) AS clicks,
         (COALESCE(c.n, 0)::numeric / NULLIF(s.n, 0))::numeric AS ctr
  FROM s LEFT JOIN c ON c.query_hash = s.query_hash
  ORDER BY searches DESC
  LIMIT LEAST(_limit, 500);
END $$;

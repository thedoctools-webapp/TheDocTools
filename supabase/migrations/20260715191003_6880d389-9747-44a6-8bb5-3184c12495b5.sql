-- 1. Trigger-maintained tsvector on category_nodes (immutable via config literal at runtime)
ALTER TABLE public.category_nodes
  ADD COLUMN IF NOT EXISTS search_tsv tsvector;

CREATE OR REPLACE FUNCTION public.tf_category_nodes_tsv()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.search_tsv :=
      setweight(to_tsvector('simple', coalesce(NEW.display_name, '')), 'A')
    || setweight(to_tsvector('simple', coalesce(NEW.slug, '')), 'A')
    || setweight(to_tsvector('simple', coalesce(NEW.short_description, '')), 'B')
    || setweight(to_tsvector('simple', coalesce(NEW.full_description, '')), 'C')
    || setweight(to_tsvector('simple', array_to_string(coalesce(NEW.keywords, ARRAY[]::text[]), ' ')), 'B');
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_category_nodes_tsv ON public.category_nodes;
CREATE TRIGGER trg_category_nodes_tsv
  BEFORE INSERT OR UPDATE OF display_name, slug, short_description, full_description, keywords
  ON public.category_nodes
  FOR EACH ROW EXECUTE FUNCTION public.tf_category_nodes_tsv();

UPDATE public.category_nodes SET display_name = display_name;  -- backfill via trigger

CREATE INDEX IF NOT EXISTS idx_category_nodes_search_tsv
  ON public.category_nodes USING GIN (search_tsv);

-- Translations FTS (only if the table exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
              WHERE table_schema='public' AND table_name='category_translations') THEN
    EXECUTE 'ALTER TABLE public.category_translations ADD COLUMN IF NOT EXISTS search_tsv tsvector';
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.tf_category_translations_tsv()
      RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $body$
      BEGIN
        NEW.search_tsv :=
            setweight(to_tsvector('simple', coalesce(NEW.display_name, '')), 'A')
          || setweight(to_tsvector('simple', coalesce(NEW.short_description, '')), 'B')
          || setweight(to_tsvector('simple', coalesce(NEW.full_description, '')), 'C');
        RETURN NEW;
      END $body$
    $fn$;
    EXECUTE 'DROP TRIGGER IF EXISTS trg_category_translations_tsv ON public.category_translations';
    EXECUTE 'CREATE TRIGGER trg_category_translations_tsv
             BEFORE INSERT OR UPDATE OF display_name, short_description, full_description
             ON public.category_translations
             FOR EACH ROW EXECUTE FUNCTION public.tf_category_translations_tsv()';
    EXECUTE 'UPDATE public.category_translations SET display_name = display_name';
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_category_translations_search_tsv
             ON public.category_translations USING GIN (search_tsv)';
  END IF;
END $$;

-- 2. Public ranked search
CREATE OR REPLACE FUNCTION public.search_categories(
  _query text,
  _taxonomy_code text DEFAULT NULL,
  _limit int DEFAULT 20
) RETURNS TABLE (
  id uuid, slug text, display_name text, short_description text,
  path text, depth int, rank real
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH q AS (SELECT websearch_to_tsquery('simple', coalesce(_query, '')) AS tsq)
  SELECT n.id, n.slug, n.display_name, n.short_description, n.path, n.depth,
         ts_rank(n.search_tsv, q.tsq) AS rank
  FROM public.category_nodes n, public.taxonomies t, q
  WHERE n.taxonomy_id = t.id
    AND n.deleted_at IS NULL
    AND n.status = 'published'
    AND n.visibility = 'public'
    AND (_taxonomy_code IS NULL OR t.code = _taxonomy_code)
    AND (q.tsq = ''::tsquery OR n.search_tsv @@ q.tsq)
  ORDER BY rank DESC, n.sort_order ASC, n.display_name ASC
  LIMIT greatest(1, least(coalesce(_limit, 20), 100));
$$;
GRANT EXECUTE ON FUNCTION public.search_categories(text, text, int) TO anon, authenticated;

-- 3. Daily analytics rollup
CREATE OR REPLACE FUNCTION public.rollup_category_analytics(_day date DEFAULT (now() AT TIME ZONE 'UTC')::date)
RETURNS TABLE (rolled bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_rolled bigint := 0;
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator')) THEN
    RAISE EXCEPTION 'Not authorized to run category analytics rollup';
  END IF;

  WITH ev AS (
    SELECT category_id,
      count(*) FILTER (WHERE event = 'CategoryViewed')     AS views,
      count(*) FILTER (WHERE event = 'CategoryImpression') AS impressions,
      count(*) FILTER (WHERE event = 'CategoryClicked')    AS clicks,
      count(*) FILTER (WHERE event = 'CategoryAIUsed')     AS ai_uses
    FROM public.category_events
    WHERE category_id IS NOT NULL
      AND created_at >= _day::timestamptz
      AND created_at <  (_day + 1)::timestamptz
    GROUP BY category_id
  )
  INSERT INTO public.category_analytics_daily
    (category_id, day, views, impressions, clicks, ctr, ai_uses)
  SELECT ev.category_id, _day, ev.views, ev.impressions, ev.clicks,
    CASE WHEN ev.impressions > 0 THEN ev.clicks::numeric / ev.impressions ELSE 0 END,
    ev.ai_uses
  FROM ev
  ON CONFLICT (category_id, day) DO UPDATE SET
    views=EXCLUDED.views, impressions=EXCLUDED.impressions, clicks=EXCLUDED.clicks,
    ctr=EXCLUDED.ctr, ai_uses=EXCLUDED.ai_uses, updated_at=now();

  GET DIAGNOSTICS v_rolled = ROW_COUNT;
  RETURN QUERY SELECT v_rolled;
END $$;
GRANT EXECUTE ON FUNCTION public.rollup_category_analytics(date) TO authenticated, service_role;

-- 4. Trending / underperforming
CREATE OR REPLACE FUNCTION public.get_trending_categories(_days int DEFAULT 7, _limit int DEFAULT 20)
RETURNS TABLE (
  category_id uuid, slug text, display_name text, path text,
  total_views bigint, total_clicks bigint, avg_ctr numeric,
  ai_uses bigint, trend_score numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT n.id, n.slug, n.display_name, n.path,
    coalesce(sum(a.views), 0)::bigint,
    coalesce(sum(a.clicks), 0)::bigint,
    coalesce(avg(a.ctr), 0)::numeric,
    coalesce(sum(a.ai_uses), 0)::bigint,
    (coalesce(sum(a.views),0)*0.5 + coalesce(sum(a.clicks),0)*1.0 + coalesce(sum(a.ai_uses),0)*2.0)::numeric
  FROM public.category_nodes n
  LEFT JOIN public.category_analytics_daily a
    ON a.category_id = n.id
   AND a.day >= (now() AT TIME ZONE 'UTC')::date - greatest(1, coalesce(_days, 7))
  WHERE n.deleted_at IS NULL AND n.status='published' AND n.visibility='public'
  GROUP BY n.id, n.slug, n.display_name, n.path
  HAVING coalesce(sum(a.views), 0) > 0
  ORDER BY 9 DESC
  LIMIT greatest(1, least(coalesce(_limit, 20), 100));
$$;

CREATE OR REPLACE FUNCTION public.get_underperforming_categories(_days int DEFAULT 30, _limit int DEFAULT 20)
RETURNS TABLE (
  category_id uuid, slug text, display_name text, path text,
  total_views bigint, total_clicks bigint, avg_ctr numeric
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT n.id, n.slug, n.display_name, n.path,
    coalesce(sum(a.views), 0)::bigint,
    coalesce(sum(a.clicks), 0)::bigint,
    coalesce(avg(a.ctr), 0)::numeric
  FROM public.category_nodes n
  LEFT JOIN public.category_analytics_daily a
    ON a.category_id = n.id
   AND a.day >= (now() AT TIME ZONE 'UTC')::date - greatest(1, coalesce(_days, 30))
  WHERE n.deleted_at IS NULL AND n.status='published' AND n.visibility='public'
  GROUP BY n.id, n.slug, n.display_name, n.path
  ORDER BY 5 ASC, 7 ASC
  LIMIT greatest(1, least(coalesce(_limit, 20), 100));
$$;

GRANT EXECUTE ON FUNCTION public.get_trending_categories(int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_underperforming_categories(int, int) TO authenticated;


CREATE OR REPLACE FUNCTION public.page_vitals_daily(
  _from date DEFAULT (current_date - interval '30 days')::date,
  _to date DEFAULT current_date
)
RETURNS TABLE(
  day date,
  path text,
  metric text,
  samples bigint,
  p50 numeric,
  p75 numeric,
  p95 numeric,
  poor_ratio numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (created_at AT TIME ZONE 'UTC')::date AS day,
    COALESCE(path, '(unknown)') AS path,
    name AS metric,
    count(*) AS samples,
    percentile_cont(0.50) WITHIN GROUP (ORDER BY (properties->>'value')::numeric) AS p50,
    percentile_cont(0.75) WITHIN GROUP (ORDER BY (properties->>'value')::numeric) AS p75,
    percentile_cont(0.95) WITHIN GROUP (ORDER BY (properties->>'value')::numeric) AS p95,
    (count(*) FILTER (WHERE properties->>'rating' = 'poor'))::numeric
      / NULLIF(count(*), 0) AS poor_ratio
  FROM public.events
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
    AND name IN ('LCP','INP','CLS','FCP','TTFB')
    AND created_at >= _from
    AND created_at <  (_to + 1)
    AND (properties->>'value') IS NOT NULL
  GROUP BY 1, 2, 3
  ORDER BY 1 DESC, 2, 3
$$;

REVOKE ALL ON FUNCTION public.page_vitals_daily(date, date) FROM public;
GRANT EXECUTE ON FUNCTION public.page_vitals_daily(date, date) TO authenticated;

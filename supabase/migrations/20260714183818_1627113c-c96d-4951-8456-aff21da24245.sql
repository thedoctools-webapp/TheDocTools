
CREATE OR REPLACE FUNCTION public.refresh_tool_metrics_daily(_days int DEFAULT 30)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _rows integer := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  WITH src AS (
    SELECT
      tool_id,
      (created_at AT TIME ZONE 'UTC')::date AS day,
      count(*)::int AS executions,
      count(*) FILTER (WHERE status = 'succeeded')::int AS successes,
      count(*) FILTER (WHERE status IN ('failed','error'))::int AS failures,
      coalesce(percentile_disc(0.5) WITHIN GROUP (ORDER BY duration_ms), 0)::int AS p50,
      coalesce(percentile_disc(0.95) WITHIN GROUP (ORDER BY duration_ms), 0)::int AS p95,
      coalesce(percentile_disc(0.99) WITHIN GROUP (ORDER BY duration_ms), 0)::int AS p99,
      coalesce(sum(tokens_in), 0)::bigint AS ti,
      coalesce(sum(tokens_out), 0)::bigint AS toi,
      coalesce(sum(cost_credits), 0)::bigint AS cc,
      count(DISTINCT user_id)::int AS uu
    FROM public.ai_runs
    WHERE tool_id IS NOT NULL
      AND deleted_at IS NULL
      AND created_at >= (now() - make_interval(days => _days))
    GROUP BY tool_id, (created_at AT TIME ZONE 'UTC')::date
  )
  INSERT INTO public.tool_execution_metrics_daily
    (tool_id, day, executions, successes, failures,
     p50_latency_ms, p95_latency_ms, p99_latency_ms,
     ai_tokens_in, ai_tokens_out, credits_consumed, unique_users)
  SELECT tool_id, day, executions, successes, failures,
         p50, p95, p99, ti, toi, cc, uu
  FROM src
  ON CONFLICT (tool_id, day) DO UPDATE SET
    executions       = EXCLUDED.executions,
    successes        = EXCLUDED.successes,
    failures         = EXCLUDED.failures,
    p50_latency_ms   = EXCLUDED.p50_latency_ms,
    p95_latency_ms   = EXCLUDED.p95_latency_ms,
    p99_latency_ms   = EXCLUDED.p99_latency_ms,
    ai_tokens_in     = EXCLUDED.ai_tokens_in,
    ai_tokens_out    = EXCLUDED.ai_tokens_out,
    credits_consumed = EXCLUDED.credits_consumed,
    unique_users     = EXCLUDED.unique_users,
    updated_at       = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_tool_metrics_daily(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_tool_metrics_daily(int) TO authenticated;

-- Ensure conflict target exists
CREATE UNIQUE INDEX IF NOT EXISTS tool_execution_metrics_daily_tool_day_uidx
  ON public.tool_execution_metrics_daily(tool_id, day);

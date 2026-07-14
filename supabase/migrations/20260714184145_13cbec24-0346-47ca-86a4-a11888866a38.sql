
-- Service-role safe rollup (bypasses admin check; only callable by cron/service_role)
CREATE OR REPLACE FUNCTION public.refresh_tool_metrics_daily_system(_days int DEFAULT 7)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _rows integer := 0;
BEGIN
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

-- Only postgres/service role should invoke directly
REVOKE ALL ON FUNCTION public.refresh_tool_metrics_daily_system(int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.refresh_tool_metrics_daily_system(int) FROM authenticated, anon;
GRANT EXECUTE ON FUNCTION public.refresh_tool_metrics_daily_system(int) TO service_role;

-- Unschedule any prior job with the same name, then (re)schedule
DO $$
DECLARE _jid bigint;
BEGIN
  SELECT jobid INTO _jid FROM cron.job WHERE jobname = 'tool_metrics_daily_rollup';
  IF _jid IS NOT NULL THEN
    PERFORM cron.unschedule(_jid);
  END IF;
END $$;

SELECT cron.schedule(
  'tool_metrics_daily_rollup',
  '15 3 * * *',
  $$ SELECT public.refresh_tool_metrics_daily_system(7); $$
);

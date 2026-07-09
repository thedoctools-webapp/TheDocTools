-- P9 | Ensure pg_cron is enabled so we can schedule maintenance work.
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Idempotently unschedule any prior versions so this migration re-runs cleanly.
DO $$
DECLARE
  job_name TEXT;
BEGIN
  FOR job_name IN
    SELECT unnest(ARRAY[
      'p9_purge_outbox_dispatched',
      'p9_purge_idempotency_expired',
      'p9_purge_rate_limit_stale',
      'p9_rollup_events_daily',
      'p9_rollup_page_views_daily'
    ])
  LOOP
    PERFORM cron.unschedule(job_name)
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = job_name);
  END LOOP;
END $$;

SELECT cron.schedule(
  'p9_purge_outbox_dispatched',
  '10 3 * * *',
  $$ SELECT public.purge_outbox_dispatched(7); $$
);

SELECT cron.schedule(
  'p9_purge_idempotency_expired',
  '20 3 * * *',
  $$ SELECT public.purge_idempotency_expired(); $$
);

SELECT cron.schedule(
  'p9_purge_rate_limit_stale',
  '15 * * * *',
  $$ SELECT public.purge_rate_limit_stale(24); $$
);

SELECT cron.schedule(
  'p9_rollup_events_daily',
  '15 0 * * *',
  $$ SELECT public.rollup_events_daily(((now() AT TIME ZONE 'utc')::date - 1)); $$
);

SELECT cron.schedule(
  'p9_rollup_page_views_daily',
  '20 0 * * *',
  $$ SELECT public.rollup_page_views_daily(((now() AT TIME ZONE 'utc')::date - 1)); $$
);
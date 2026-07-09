
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'archive_audit_logs_weekly') THEN
    PERFORM cron.unschedule('archive_audit_logs_weekly');
  END IF;
  PERFORM cron.schedule(
    'archive_audit_logs_weekly',
    '0 3 * * 0',
    $cron$ SELECT public.archive_old_audit_logs(90); $cron$
  );
END $$;

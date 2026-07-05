
CREATE OR REPLACE FUNCTION public.archive_old_audit_logs(_older_than_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  moved integer;
BEGIN
  WITH cutoff AS (
    SELECT now() - make_interval(days => _older_than_days) AS ts
  ),
  moved_rows AS (
    DELETE FROM public.audit_logs
    WHERE created_at < (SELECT ts FROM cutoff)
    RETURNING *
  )
  INSERT INTO public.audit_log_archives
    SELECT * FROM moved_rows;
  GET DIAGNOSTICS moved = ROW_COUNT;
  RETURN moved;
END;
$$;

-- Schedule weekly on Sundays 03:00 UTC (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('archive-audit-logs-weekly')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'archive-audit-logs-weekly');
    PERFORM cron.schedule(
      'archive-audit-logs-weekly',
      '0 3 * * 0',
      $cron$ SELECT public.archive_old_audit_logs(90); $cron$
    );
  END IF;
END $$;

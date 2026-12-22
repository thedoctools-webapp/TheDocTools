ALTER TABLE public.audit_log_archives
  ADD COLUMN records jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.audit_log_archives.records IS
  'Archived audit entries as a JSON array; administrator-only through the existing table policy.';

CREATE OR REPLACE FUNCTION public.archive_old_audit_logs(_older_than_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  moved integer;
BEGIN
  IF _older_than_days < 1 THEN
    RAISE EXCEPTION 'archive age must be at least one day';
  END IF;

  WITH moved_rows AS (
    DELETE FROM public.audit_logs
    WHERE id IN (
      SELECT id
      FROM public.audit_logs
      WHERE created_at < now() - make_interval(days => _older_than_days)
      ORDER BY created_at, id
      LIMIT 10000
    )
    RETURNING *
  ),
  archived AS (
    INSERT INTO public.audit_log_archives (
      period_start,
      period_end,
      storage_path,
      record_count,
      size_bytes,
      records
    )
    SELECT
      period_start,
      period_end,
      'database://audit_log_archives#records',
      record_count,
      pg_column_size(records)::bigint,
      records
    FROM (
      SELECT
        min(created_at) AS period_start,
        max(created_at) AS period_end,
        count(*)::integer AS record_count,
        jsonb_agg(to_jsonb(moved_rows) ORDER BY created_at, id) AS records
      FROM moved_rows
      HAVING count(*) > 0
    ) AS archive_row
  )
  SELECT count(*)::integer INTO moved FROM moved_rows;

  RETURN COALESCE(moved, 0);
END;
$$;

SELECT public.archive_old_audit_logs(90);
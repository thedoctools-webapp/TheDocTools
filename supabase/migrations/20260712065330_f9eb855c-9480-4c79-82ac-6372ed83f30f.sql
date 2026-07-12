
-- 1) outbox_events: add status CHECK
ALTER TABLE public.outbox_events
  DROP CONSTRAINT IF EXISTS outbox_events_status_check;
ALTER TABLE public.outbox_events
  ADD CONSTRAINT outbox_events_status_check
  CHECK (status IN ('pending','in_flight','dispatched','failed'));

-- 2) notification_dispatch_jobs: hardening
ALTER TABLE public.notification_dispatch_jobs
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 8,
  ADD COLUMN IF NOT EXISTS next_attempt_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.notification_dispatch_jobs
  DROP CONSTRAINT IF EXISTS notification_dispatch_jobs_status_check;
ALTER TABLE public.notification_dispatch_jobs
  ADD CONSTRAINT notification_dispatch_jobs_status_check
  CHECK (status IN ('pending','in_flight','sent','failed','dead_letter'));

CREATE INDEX IF NOT EXISTS notification_dispatch_jobs_claim_idx
  ON public.notification_dispatch_jobs (next_attempt_at)
  WHERE status = 'pending';

CREATE OR REPLACE FUNCTION public.claim_notification_dispatch_batch(_limit integer DEFAULT 25)
RETURNS SETOF public.notification_dispatch_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT id FROM public.notification_dispatch_jobs
    WHERE status = 'pending'
      AND next_attempt_at <= now()
      AND scheduled_at <= now()
    ORDER BY next_attempt_at
    FOR UPDATE SKIP LOCKED
    LIMIT _limit
  )
  UPDATE public.notification_dispatch_jobs e
     SET status = 'in_flight',
         attempts = e.attempts + 1
    FROM claimed
   WHERE e.id = claimed.id
  RETURNING e.*;
END $$;

CREATE OR REPLACE FUNCTION public.mark_notification_dispatch_success(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.notification_dispatch_jobs
     SET status = 'sent',
         processed_at = now(),
         last_error = NULL
   WHERE id = _id;
END $$;

CREATE OR REPLACE FUNCTION public.mark_notification_dispatch_failed(_id uuid, _error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_attempts int; v_max int;
BEGIN
  SELECT attempts, max_attempts INTO v_attempts, v_max
    FROM public.notification_dispatch_jobs WHERE id = _id;

  IF v_attempts >= v_max THEN
    UPDATE public.notification_dispatch_jobs
       SET status = 'dead_letter',
           last_error = LEFT(COALESCE(_error,''), 2048),
           processed_at = now()
     WHERE id = _id;
  ELSE
    UPDATE public.notification_dispatch_jobs
       SET status = 'pending',
           last_error = LEFT(COALESCE(_error,''), 2048),
           next_attempt_at = now() + make_interval(secs => LEAST(3600, POWER(2, v_attempts)::int * 30))
     WHERE id = _id;
  END IF;
END $$;

-- 3) analytics_rollup_jobs: status CHECK + helpers
ALTER TABLE public.analytics_rollup_jobs
  DROP CONSTRAINT IF EXISTS analytics_rollup_jobs_status_check;
ALTER TABLE public.analytics_rollup_jobs
  ADD CONSTRAINT analytics_rollup_jobs_status_check
  CHECK (status IN ('running','succeeded','failed'));

CREATE OR REPLACE FUNCTION public.start_analytics_rollup_job(_job_name text, _from timestamptz, _to timestamptz)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  INSERT INTO public.analytics_rollup_jobs (job_name, watermark_from, watermark_to, status)
  VALUES (_job_name, _from, _to, 'running')
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.finish_analytics_rollup_job(_id uuid, _rows bigint DEFAULT 0, _error text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.analytics_rollup_jobs
     SET status = CASE WHEN _error IS NULL THEN 'succeeded' ELSE 'failed' END,
         rows_processed = COALESCE(_rows, 0),
         error = _error,
         finished_at = now()
   WHERE id = _id;
END $$;

-- 4) search_reindex_jobs: status CHECK + index + helpers
ALTER TABLE public.search_reindex_jobs
  DROP CONSTRAINT IF EXISTS search_reindex_jobs_status_check;
ALTER TABLE public.search_reindex_jobs
  ADD CONSTRAINT search_reindex_jobs_status_check
  CHECK (status IN ('running','succeeded','failed'));

CREATE INDEX IF NOT EXISTS search_reindex_jobs_name_started_idx
  ON public.search_reindex_jobs (job_name, started_at DESC);

CREATE OR REPLACE FUNCTION public.start_search_reindex_job(_job_name text, _from timestamptz DEFAULT NULL, _to timestamptz DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  INSERT INTO public.search_reindex_jobs (job_name, watermark_from, watermark_to, status)
  VALUES (_job_name, _from, _to, 'running')
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.finish_search_reindex_job(_id uuid, _rows bigint DEFAULT 0, _error text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.search_reindex_jobs
     SET status = CASE WHEN _error IS NULL THEN 'succeeded' ELSE 'failed' END,
         rows_processed = COALESCE(_rows, 0),
         error = _error,
         finished_at = now()
   WHERE id = _id;
END $$;

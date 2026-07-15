-- Wave 4: Queue dispatch RPCs + Wave 5: Realtime publication for executions

-- Claim a batch of pending jobs with a lease (SKIP LOCKED)
CREATE OR REPLACE FUNCTION public.claim_execution_jobs(
  _worker_id TEXT,
  _batch INT DEFAULT 5,
  _lease_seconds INT DEFAULT 60,
  _queues TEXT[] DEFAULT ARRAY['realtime','high','normal','low','batch']
)
RETURNS SETOF public.execution_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT id
    FROM public.execution_jobs
    WHERE status = 'pending'
      AND available_at <= now()
      AND queue = ANY(_queues)
    ORDER BY
      CASE priority
        WHEN 'realtime' THEN 1
        WHEN 'high'     THEN 2
        WHEN 'normal'   THEN 3
        WHEN 'low'      THEN 4
        WHEN 'batch'    THEN 5
      END,
      available_at
    LIMIT _batch
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.execution_jobs j
     SET status      = 'claimed',
         claimed_by  = _worker_id,
         claimed_at  = now(),
         available_at = now() + make_interval(secs => _lease_seconds),
         attempt     = j.attempt + 1,
         updated_at  = now()
    FROM picked
   WHERE j.id = picked.id
   RETURNING j.*;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_execution_jobs(TEXT,INT,INT,TEXT[]) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.claim_execution_jobs(TEXT,INT,INT,TEXT[]) TO service_role;

-- Mark job success -> also flips tool_executions.status
CREATE OR REPLACE FUNCTION public.mark_execution_job_success(
  _job_id UUID,
  _result_ref TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _exec UUID;
BEGIN
  UPDATE public.execution_jobs
     SET status = 'done', updated_at = now()
   WHERE id = _job_id
  RETURNING execution_id INTO _exec;

  IF _exec IS NULL THEN RETURN; END IF;

  UPDATE public.tool_executions
     SET status      = 'succeeded',
         result_ref  = COALESCE(_result_ref, result_ref),
         finished_at = now(),
         duration_ms = COALESCE(duration_ms, EXTRACT(EPOCH FROM (now() - COALESCE(started_at, queued_at)))*1000)::int,
         updated_at  = now()
   WHERE id = _exec;

  INSERT INTO public.execution_events(execution_id, event_type, payload)
  VALUES (_exec, 'execution.succeeded', jsonb_build_object('result_ref', _result_ref));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_execution_job_success(UUID,TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.mark_execution_job_success(UUID,TEXT) TO service_role;

-- Mark job failure with exponential backoff + dead-letter after N attempts
CREATE OR REPLACE FUNCTION public.mark_execution_job_failure(
  _job_id UUID,
  _error JSONB,
  _max_attempts INT DEFAULT 5
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _job   public.execution_jobs;
  _delay INT;
  _dead  BOOLEAN;
BEGIN
  SELECT * INTO _job FROM public.execution_jobs WHERE id = _job_id;
  IF NOT FOUND THEN RETURN; END IF;

  _dead := _job.attempt >= _max_attempts;
  -- exponential backoff: 2^attempt seconds, capped at 15 min, +/- 20% jitter
  _delay := LEAST(900, POWER(2, GREATEST(_job.attempt,1))::int);
  _delay := _delay + (random() * _delay * 0.4 - _delay * 0.2)::int;

  UPDATE public.execution_jobs
     SET status       = CASE WHEN _dead THEN 'dead' ELSE 'pending' END,
         claimed_by   = NULL,
         claimed_at   = NULL,
         available_at = CASE WHEN _dead THEN available_at ELSE now() + make_interval(secs => _delay) END,
         last_error   = _error,
         updated_at   = now()
   WHERE id = _job_id;

  INSERT INTO public.execution_retries(execution_id, attempt, reason, error, backoff_ms, scheduled_at)
  VALUES (_job.execution_id, _job.attempt, CASE WHEN _dead THEN 'dead_letter' ELSE 'retry' END,
          _error, _delay*1000, now() + make_interval(secs => _delay));

  IF _dead THEN
    UPDATE public.tool_executions
       SET status = 'dead_lettered', error = _error, finished_at = now(), updated_at = now()
     WHERE id = _job.execution_id;
    INSERT INTO public.execution_events(execution_id, event_type, payload)
    VALUES (_job.execution_id, 'execution.dead_lettered', _error);
  ELSE
    INSERT INTO public.execution_events(execution_id, event_type, payload)
    VALUES (_job.execution_id, 'execution.retry_scheduled',
            jsonb_build_object('attempt', _job.attempt, 'delay_seconds', _delay));
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.mark_execution_job_failure(UUID,JSONB,INT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.mark_execution_job_failure(UUID,JSONB,INT) TO service_role;

-- Reclaim jobs whose lease expired (worker crashed mid-run)
CREATE OR REPLACE FUNCTION public.reclaim_stale_execution_jobs()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _n INT;
BEGIN
  UPDATE public.execution_jobs
     SET status = 'pending', claimed_by = NULL, claimed_at = NULL, updated_at = now()
   WHERE status = 'claimed' AND available_at < now();
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reclaim_stale_execution_jobs() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.reclaim_stale_execution_jobs() TO service_role;

-- Wave 5: cleanup expired artifacts (rows only; storage cleanup done by edge fn)
CREATE OR REPLACE FUNCTION public.cleanup_expired_execution_artifacts()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _n INT;
BEGIN
  DELETE FROM public.execution_artifacts
   WHERE expires_at IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_execution_artifacts() FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.cleanup_expired_execution_artifacts() TO service_role;

-- Wave 5: Realtime publication for live status/logs
ALTER TABLE public.tool_executions REPLICA IDENTITY FULL;
ALTER TABLE public.execution_stages REPLICA IDENTITY FULL;
ALTER TABLE public.execution_events REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                 WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='tool_executions') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tool_executions;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                 WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='execution_stages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.execution_stages;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                 WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='execution_events') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.execution_events;
  END IF;
END $$;

-- Ensure pg_cron + pg_net available for scheduled worker/cleanup invocations
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

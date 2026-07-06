
-- 1. outbox_events
CREATE TABLE IF NOT EXISTS public.outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  aggregate_type TEXT,
  aggregate_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dispatched_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_outbox_pending
  ON public.outbox_events(next_attempt_at)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_outbox_topic ON public.outbox_events(topic);
CREATE INDEX IF NOT EXISTS idx_outbox_aggregate ON public.outbox_events(aggregate_type, aggregate_id);

GRANT SELECT ON public.outbox_events TO authenticated;
GRANT ALL ON public.outbox_events TO service_role;

ALTER TABLE public.outbox_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view outbox"
  ON public.outbox_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_outbox_events_updated_at
  BEFORE UPDATE ON public.outbox_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. enqueue_outbox helper (SECURITY DEFINER so triggers/functions can enqueue)
CREATE OR REPLACE FUNCTION public.enqueue_outbox(
  _topic TEXT,
  _payload JSONB DEFAULT '{}'::jsonb,
  _aggregate_type TEXT DEFAULT NULL,
  _aggregate_id TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _id UUID;
BEGIN
  INSERT INTO public.outbox_events (topic, payload, aggregate_type, aggregate_id)
  VALUES (_topic, COALESCE(_payload, '{}'::jsonb), _aggregate_type, _aggregate_id)
  RETURNING id INTO _id;
  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_outbox(TEXT, JSONB, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_outbox(TEXT, JSONB, TEXT, TEXT) TO service_role;

-- 3. claim_outbox_batch: atomically claim pending events (skip locked)
CREATE OR REPLACE FUNCTION public.claim_outbox_batch(_limit INTEGER DEFAULT 25)
RETURNS SETOF public.outbox_events
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT id FROM public.outbox_events
    WHERE status = 'pending' AND next_attempt_at <= now()
    ORDER BY next_attempt_at
    FOR UPDATE SKIP LOCKED
    LIMIT _limit
  )
  UPDATE public.outbox_events e
     SET status = 'in_flight',
         attempts = e.attempts + 1,
         updated_at = now()
    FROM claimed
   WHERE e.id = claimed.id
  RETURNING e.*;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_outbox_batch(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_outbox_batch(INTEGER) TO service_role;

-- 4. mark_outbox_dispatched
CREATE OR REPLACE FUNCTION public.mark_outbox_dispatched(_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.outbox_events
     SET status = 'dispatched',
         dispatched_at = now(),
         last_error = NULL,
         updated_at = now()
   WHERE id = _id;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_outbox_dispatched(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_outbox_dispatched(UUID) TO service_role;

-- 5. mark_outbox_failed with exponential backoff
CREATE OR REPLACE FUNCTION public.mark_outbox_failed(_id UUID, _error TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _attempts INTEGER;
  _max INTEGER;
BEGIN
  SELECT attempts, max_attempts INTO _attempts, _max
  FROM public.outbox_events WHERE id = _id;

  IF _attempts >= _max THEN
    UPDATE public.outbox_events
       SET status = 'failed', last_error = _error, updated_at = now()
     WHERE id = _id;
  ELSE
    UPDATE public.outbox_events
       SET status = 'pending',
           last_error = _error,
           next_attempt_at = now() + make_interval(secs => LEAST(3600, POWER(2, _attempts)::int * 30)),
           updated_at = now()
     WHERE id = _id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_outbox_failed(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_outbox_failed(UUID, TEXT) TO service_role;

-- 6. db_table_stats (admin-only observability)
CREATE OR REPLACE FUNCTION public.db_table_stats()
RETURNS TABLE(table_name TEXT, estimated_rows BIGINT, total_bytes BIGINT, total_pretty TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  RETURN QUERY
  SELECT c.relname::TEXT,
         c.reltuples::BIGINT,
         pg_total_relation_size(c.oid)::BIGINT,
         pg_size_pretty(pg_total_relation_size(c.oid))::TEXT
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
  ORDER BY pg_total_relation_size(c.oid) DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.db_table_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.db_table_stats() TO authenticated, service_role;

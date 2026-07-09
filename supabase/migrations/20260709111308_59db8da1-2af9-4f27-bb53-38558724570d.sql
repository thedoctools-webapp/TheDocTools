-- P8 | Daily AI usage counter used by ai-run to enforce a per-user cap.
CREATE OR REPLACE FUNCTION public.ai_runs_last_24h(_user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(COUNT(*), 0)::int
  FROM public.ai_runs
  WHERE user_id = _user_id
    AND created_at > now() - interval '24 hours';
$$;

REVOKE ALL ON FUNCTION public.ai_runs_last_24h(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_runs_last_24h(uuid) TO service_role;

-- P8 | Purge dispatched outbox events older than 7 days. Called by cron
-- or on-demand from an admin surface. Returns the number of rows removed.
CREATE OR REPLACE FUNCTION public.purge_outbox_dispatched(_older_than_days integer DEFAULT 7)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  removed integer;
BEGIN
  DELETE FROM public.outbox_events
   WHERE status = 'dispatched'
     AND COALESCE(dispatched_at, updated_at) < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_outbox_dispatched(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_outbox_dispatched(integer) TO service_role;

-- P8 | Purge expired rate-limit and idempotency rows so these tables stay hot.
CREATE OR REPLACE FUNCTION public.purge_rate_limit_stale(_older_than_hours integer DEFAULT 24)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.request_rate_limits
   WHERE window_start < now() - make_interval(hours => _older_than_hours);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_rate_limit_stale(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_rate_limit_stale(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.purge_idempotency_expired()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE removed integer;
BEGIN
  DELETE FROM public.idempotency_keys
   WHERE expires_at < now() - interval '1 hour';
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_idempotency_expired() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_idempotency_expired() TO service_role;
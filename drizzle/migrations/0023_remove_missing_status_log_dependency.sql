CREATE OR REPLACE FUNCTION public.get_public_status_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  outbox_pending integer;
  outbox_failed integer;
  outbox_dispatched_24h integer;
  events_24h integer;
  ai_runs_24h integer;
  last_rls_test jsonb := NULL;
BEGIN
  SELECT count(*) INTO outbox_pending
  FROM public.outbox_events WHERE status = 'pending';
  SELECT count(*) INTO outbox_failed
  FROM public.outbox_events WHERE status = 'failed';
  SELECT count(*) INTO outbox_dispatched_24h
  FROM public.outbox_events
  WHERE status = 'dispatched'
    AND COALESCE(dispatched_at, updated_at) > now() - interval '24 hours';
  SELECT count(*) INTO events_24h
  FROM public.analytics_events
  WHERE created_at > now() - interval '24 hours';
  SELECT count(*) INTO ai_runs_24h
  FROM public.ai_runs
  WHERE created_at > now() - interval '24 hours';

  RETURN jsonb_build_object(
    'generated_at', now(),
    'outbox', jsonb_build_object(
      'pending', outbox_pending,
      'failed', outbox_failed,
      'dispatched_24h', outbox_dispatched_24h
    ),
    'events_24h', events_24h,
    'ai_runs_24h', ai_runs_24h,
    'rls_self_test', COALESCE(last_rls_test, 'null'::jsonb)
  );
END;
$$;
GRANT EXECUTE ON FUNCTION public.get_public_status_snapshot() TO anon, authenticated, service_role;
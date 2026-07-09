
CREATE OR REPLACE FUNCTION public.get_public_status_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  outbox_pending int;
  outbox_failed int;
  outbox_dispatched_24h int;
  events_24h int;
  ai_runs_24h int;
  last_rls_test jsonb;
BEGIN
  SELECT count(*) INTO outbox_pending FROM public.outbox_events WHERE status = 'pending';
  SELECT count(*) INTO outbox_failed FROM public.outbox_events WHERE status = 'failed';
  SELECT count(*) INTO outbox_dispatched_24h
    FROM public.outbox_events
    WHERE status = 'dispatched' AND COALESCE(dispatched_at, updated_at) > now() - interval '24 hours';
  SELECT count(*) INTO events_24h FROM public.events WHERE created_at > now() - interval '24 hours';
  SELECT count(*) INTO ai_runs_24h FROM public.ai_runs WHERE created_at > now() - interval '24 hours';

  SELECT to_jsonb(sl) - 'id' INTO last_rls_test
    FROM public.service_logs sl
    WHERE sl.name = 'rls_self_test'
    ORDER BY sl.created_at DESC LIMIT 1;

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

REVOKE ALL ON FUNCTION public.get_public_status_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_status_snapshot() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.run_rls_self_test_service()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid_a uuid := gen_random_uuid();
  uid_b uuid := gen_random_uuid();
  proj_id uuid;
  leaked int;
  results jsonb := '[]'::jsonb;
  total_fail int := 0;
BEGIN
  BEGIN
    INSERT INTO public.projects (id, user_id, name)
    VALUES (gen_random_uuid(), uid_a, '__rls_test__') RETURNING id INTO proj_id;

    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked FROM public.projects WHERE id = proj_id;
    PERFORM set_config('request.jwt.claim.sub', '', true);

    results := results || jsonb_build_object(
      'test', 'projects.select_isolation',
      'passed', leaked = 0,
      'detail', format('user_b saw %s rows', leaked)
    );
    IF leaked <> 0 THEN total_fail := total_fail + 1; END IF;

    DELETE FROM public.projects WHERE id = proj_id;
  EXCEPTION WHEN OTHERS THEN
    total_fail := total_fail + 1;
    results := results || jsonb_build_object('test','projects.select_isolation','passed',false,'detail',SQLERRM);
  END;

  BEGIN
    INSERT INTO public.notifications (user_id, type, title)
    VALUES (uid_a, 'test', '__rls_test__');

    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked FROM public.notifications
      WHERE user_id = uid_a AND title = '__rls_test__';
    PERFORM set_config('request.jwt.claim.sub', '', true);

    results := results || jsonb_build_object(
      'test','notifications.select_isolation',
      'passed', leaked = 0,
      'detail', format('user_b saw %s rows', leaked)
    );
    IF leaked <> 0 THEN total_fail := total_fail + 1; END IF;

    DELETE FROM public.notifications WHERE user_id = uid_a AND title = '__rls_test__';
  EXCEPTION WHEN OTHERS THEN
    total_fail := total_fail + 1;
    results := results || jsonb_build_object('test','notifications.select_isolation','passed',false,'detail',SQLERRM);
  END;

  PERFORM set_config('request.jwt.claim.sub', '', true);

  INSERT INTO public.service_logs (name, level, message, meta)
  VALUES (
    'rls_self_test',
    CASE WHEN total_fail = 0 THEN 'info' ELSE 'error' END,
    format('RLS self-test: %s failures', total_fail),
    jsonb_build_object('results', results, 'failures', total_fail)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_rls_self_test_service() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_rls_self_test_service() TO service_role;

-- Schedule the weekly self-test (Mondays 04:00 UTC)
DO $sched$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('p11_rls_self_test_weekly')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'p11_rls_self_test_weekly');
    PERFORM cron.schedule(
      'p11_rls_self_test_weekly',
      '0 4 * * 1',
      $cron$SELECT public.run_rls_self_test_service();$cron$
    );
  END IF;
END
$sched$;

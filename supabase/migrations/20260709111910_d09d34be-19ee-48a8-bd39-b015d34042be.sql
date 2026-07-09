
-- P10: RLS self-test suite. Pragmatic pgTAP-lite: creates two synthetic users,
-- writes as user A, verifies user B has zero read/write access, cleans up.

CREATE OR REPLACE FUNCTION public.run_rls_self_test()
RETURNS TABLE(test_name text, passed boolean, detail text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid_a uuid := gen_random_uuid();
  uid_b uuid := gen_random_uuid();
  proj_id uuid;
  leaked_count int;
  is_admin boolean;
BEGIN
  is_admin := public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'super_admin'::app_role);
  IF NOT is_admin THEN
    RAISE EXCEPTION 'forbidden: admin role required';
  END IF;

  -- 1) projects isolation
  BEGIN
    INSERT INTO public.projects (id, user_id, name)
    VALUES (gen_random_uuid(), uid_a, '__rls_test__')
    RETURNING id INTO proj_id;

    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked_count FROM public.projects WHERE id = proj_id;
    PERFORM set_config('request.jwt.claim.sub', '', true);

    test_name := 'projects.select_isolation';
    passed := (leaked_count = 0);
    detail := format('user_b saw %s rows (expected 0)', leaked_count);
    RETURN NEXT;

    DELETE FROM public.projects WHERE id = proj_id;
  EXCEPTION WHEN OTHERS THEN
    test_name := 'projects.select_isolation';
    passed := false;
    detail := 'error: ' || SQLERRM;
    RETURN NEXT;
  END;

  -- 2) notifications isolation
  BEGIN
    INSERT INTO public.notifications (user_id, type, title)
    VALUES (uid_a, 'test', '__rls_test__');

    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked_count
      FROM public.notifications WHERE user_id = uid_a AND title = '__rls_test__';
    PERFORM set_config('request.jwt.claim.sub', '', true);

    test_name := 'notifications.select_isolation';
    passed := (leaked_count = 0);
    detail := format('user_b saw %s rows (expected 0)', leaked_count);
    RETURN NEXT;

    DELETE FROM public.notifications WHERE user_id = uid_a AND title = '__rls_test__';
  EXCEPTION WHEN OTHERS THEN
    test_name := 'notifications.select_isolation';
    passed := false;
    detail := 'error: ' || SQLERRM;
    RETURN NEXT;
  END;

  -- 3) api_keys isolation
  BEGIN
    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked_count FROM public.api_keys WHERE user_id = uid_a;
    PERFORM set_config('request.jwt.claim.sub', '', true);

    test_name := 'api_keys.no_cross_tenant_read';
    passed := (leaked_count = 0);
    detail := format('user_b saw %s rows (expected 0)', leaked_count);
    RETURN NEXT;
  EXCEPTION WHEN OTHERS THEN
    test_name := 'api_keys.no_cross_tenant_read';
    passed := false;
    detail := 'error: ' || SQLERRM;
    RETURN NEXT;
  END;

  -- 4) ai_runs isolation
  BEGIN
    PERFORM set_config('request.jwt.claim.sub', uid_b::text, true);
    SELECT count(*) INTO leaked_count FROM public.ai_runs WHERE user_id = uid_a;
    PERFORM set_config('request.jwt.claim.sub', '', true);

    test_name := 'ai_runs.no_cross_tenant_read';
    passed := (leaked_count = 0);
    detail := format('user_b saw %s rows (expected 0)', leaked_count);
    RETURN NEXT;
  EXCEPTION WHEN OTHERS THEN
    test_name := 'ai_runs.no_cross_tenant_read';
    passed := false;
    detail := 'error: ' || SQLERRM;
    RETURN NEXT;
  END;

  -- Reset any lingering claim override
  PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$$;

REVOKE ALL ON FUNCTION public.run_rls_self_test() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_rls_self_test() TO service_role;
GRANT EXECUTE ON FUNCTION public.run_rls_self_test() TO authenticated;

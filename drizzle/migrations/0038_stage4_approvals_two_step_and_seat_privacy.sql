-- 1. Approvals: admin access needs two-step verification
ALTER POLICY "Admins view agent approvals" ON public.ai_agent_approvals
  USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) AND session_is_aal2());

ALTER POLICY "Admins decide independent agent approvals" ON public.ai_agent_approvals
  USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
         AND session_is_aal2()
         AND (requested_by IS DISTINCT FROM auth.uid()) AND (status = 'pending'::text))
  WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
         AND session_is_aal2()
         AND (requested_by IS DISTINCT FROM auth.uid()) AND (decided_by = auth.uid())
         AND (status = ANY (ARRAY['approved'::text, 'rejected'::text])));

ALTER POLICY "admins view all approvals" ON public.ai_workflow_approvals
  USING (has_role(auth.uid(), 'admin'::app_role) AND session_is_aal2());

-- 2. Private counters used by the seat-limit trigger
CREATE OR REPLACE FUNCTION public.workspace_seat_count(_workspace_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT count(*)::int FROM public.workspace_members
  WHERE workspace_id = _workspace_id AND status IN ('active','pending');
$fn$;

CREATE OR REPLACE FUNCTION public.workspace_seat_cap(_workspace_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT COALESCE(
    (SELECT seats FROM public.subscriptions
      WHERE workspace_id = _workspace_id AND status IN ('active','trialing')
      ORDER BY created_at DESC LIMIT 1),
    5);
$fn$;

REVOKE ALL ON FUNCTION public.workspace_seat_count(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.workspace_seat_cap(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_seat_count(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.workspace_seat_cap(uuid) TO service_role;

-- 3. Callable versions answer only for the caller's own workspace, a platform admin or the server
CREATE OR REPLACE FUNCTION public.workspace_seat_usage(_workspace_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT CASE WHEN auth.uid() IS NULL
      OR EXISTS (SELECT 1 FROM public.workspace_members m
                 WHERE m.workspace_id = _workspace_id AND m.user_id = auth.uid()
                   AND m.status IN ('active','pending'))
      OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
    THEN public.workspace_seat_count(_workspace_id) END;
$fn$;

CREATE OR REPLACE FUNCTION public.workspace_seat_limit(_workspace_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT CASE WHEN auth.uid() IS NULL
      OR EXISTS (SELECT 1 FROM public.workspace_members m
                 WHERE m.workspace_id = _workspace_id AND m.user_id = auth.uid()
                   AND m.status IN ('active','pending'))
      OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
    THEN public.workspace_seat_cap(_workspace_id) END;
$fn$;

-- 4. Seat-limit trigger uses the private counters (same rule as before)
CREATE OR REPLACE FUNCTION public.enforce_workspace_seat_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  used int;
  cap int;
BEGIN
  IF NEW.status NOT IN ('active','pending') THEN
    RETURN NEW;
  END IF;
  SELECT public.workspace_seat_count(NEW.workspace_id) INTO used;
  SELECT public.workspace_seat_cap(NEW.workspace_id) INTO cap;
  IF used >= cap THEN
    RAISE EXCEPTION 'seat_limit_reached: workspace has % of % seats in use', used, cap
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

-- 5. Built-in checks (simulated sign-ins; test rows rolled back)
DO $$
DECLARE
  u_user uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6';
  ws_own uuid := 'c0d40d7f-cd96-4c0c-b3fe-db47a054a1ac';
  ws_other uuid := '1ddf7d36-1c74-4494-aeeb-45baba6c4067';
  u_admin1 uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b';
  u_super uuid := '451db015-286c-45fb-9a97-42b4d8a56460';
  a int; b int; c int; d int; ok boolean; n int; before_rows int; i int; raised boolean;
BEGIN
  SELECT count(*) INTO before_rows FROM public.workspace_members;

  -- ordinary member: own workspace answered, another workspace not
  PERFORM set_config('request.jwt.claims', json_build_object('sub',u_user,'role','authenticated','aal','aal1')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT public.workspace_seat_usage(ws_own), public.workspace_seat_usage(ws_other),
         public.workspace_seat_limit(ws_own), public.workspace_seat_limit(ws_other) INTO a, b, c, d;
  RESET ROLE;
  IF a IS DISTINCT FROM 1 OR b IS NOT NULL OR c IS DISTINCT FROM 5 OR d IS NOT NULL THEN
    RAISE EXCEPTION 'TEST FAILED member seat figures: % % % %', a, b, c, d;
  END IF;

  -- ordinary member cannot call the private counter
  raised := false;
  BEGIN
    SET LOCAL ROLE authenticated;
    PERFORM public.workspace_seat_count(ws_other);
    RESET ROLE;
  EXCEPTION WHEN insufficient_privilege THEN raised := true; RESET ROLE;
  END;
  IF NOT raised THEN RAISE EXCEPTION 'TEST FAILED private counter callable by a signed-in user'; END IF;

  -- admin without two-step: approvals rule false; super admin with two-step: true, and sees other workspace count
  PERFORM set_config('request.jwt.claims', json_build_object('sub',u_admin1,'role','authenticated','aal','aal1')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) AND session_is_aal2()) INTO ok;
  SELECT count(*) INTO n FROM public.ai_agent_approvals;
  RESET ROLE;
  IF ok THEN RAISE EXCEPTION 'TEST FAILED admin without two-step passes the approvals rule'; END IF;

  PERFORM set_config('request.jwt.claims', json_build_object('sub',u_super,'role','authenticated','aal','aal2')::text, true);
  SET LOCAL ROLE authenticated;
  SELECT ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)) AND session_is_aal2()) INTO ok;
  SELECT public.workspace_seat_usage(ws_other) INTO a;
  SELECT count(*) INTO n FROM public.ai_agent_approvals;
  SELECT count(*) INTO n FROM public.ai_workflow_approvals;
  RESET ROLE;
  IF NOT ok OR a IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'TEST FAILED super admin with two-step: % %', ok, a; END IF;

  -- the three rules now carry the two-step condition
  SELECT count(*) INTO n FROM pg_policies WHERE schemaname='public'
    AND policyname IN ('Admins view agent approvals','Admins decide independent agent approvals','admins view all approvals')
    AND qual LIKE '%session_is_aal2()%';
  IF n <> 3 THEN RAISE EXCEPTION 'TEST FAILED two-step condition present on % of 3 rules', n; END IF;

  -- server (no sign-in): figures answered, and the 5-seat limit still stops a sixth member
  PERFORM set_config('request.jwt.claims', '', true);
  IF public.workspace_seat_usage(ws_own) IS DISTINCT FROM 1 OR public.workspace_seat_limit(ws_own) IS DISTINCT FROM 5 THEN
    RAISE EXCEPTION 'TEST FAILED server seat figures';
  END IF;
  raised := false;
  BEGIN
    FOR i IN 1..4 LOOP
      INSERT INTO public.workspace_members (workspace_id, role, invited_email, status, invite_token, invite_expires_at)
      VALUES (ws_own, 'member', 'seat-test-' || i || '@example.invalid', 'pending', 'seat-test-' || i || '-' || gen_random_uuid(), now() + interval '1 day');
    END LOOP;
    BEGIN
      INSERT INTO public.workspace_members (workspace_id, role, invited_email, status, invite_token, invite_expires_at)
      VALUES (ws_own, 'member', 'seat-test-5@example.invalid', 'pending', 'seat-test-5-' || gen_random_uuid(), now() + interval '1 day');
    EXCEPTION WHEN check_violation THEN
      IF SQLERRM LIKE 'seat_limit_reached%' THEN raised := true; ELSE RAISE; END IF;
    END;
    RAISE EXCEPTION 'SEAT_TEST_ROLLBACK %', raised;
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM = 'SEAT_TEST_ROLLBACK t' THEN raised := true;
    ELSE RAISE EXCEPTION 'TEST FAILED seat limit: %', SQLERRM; END IF;
  END;

  SELECT count(*) INTO n FROM public.workspace_members;
  IF n <> before_rows THEN RAISE EXCEPTION 'TEST FAILED member rows changed: % -> %', before_rows, n; END IF;
END $$;
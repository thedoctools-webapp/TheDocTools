-- 1. Organisation admins cannot assign a role to themselves ------------------
CREATE OR REPLACE FUNCTION public.authz_guard_role_binding()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _actor uuid := auth.uid();
  _row public.authz_role_bindings;
  _key text; _sys boolean; _rscope public.authz_scope_type; _rorg uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN _row := OLD; ELSE _row := NEW; END IF;
  SELECT r.key, r.is_system, r.scope_type, r.org_id INTO _key, _sys, _rscope, _rorg
  FROM public.authz_roles r WHERE r.id = _row.role_id;

  IF _actor IS NULL THEN
    IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
      RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
    END IF;
    RETURN _row; -- service role and internal jobs
  END IF;

  IF _key = 'super_admin' AND COALESCE(_sys, false)
     AND NOT public.has_role(_actor, 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'only a super admin may grant or change the super_admin role' USING ERRCODE = '42501';
  END IF;

  IF public.has_role(_actor, 'admin'::public.app_role)
     OR public.has_role(_actor, 'super_admin'::public.app_role) THEN
    RETURN _row;
  END IF;

  IF _row.org_id IS NULL
     OR _row.scope_type <> 'org'::public.authz_scope_type
     OR _row.scope_id IS DISTINCT FROM _row.org_id
     OR _rscope IS DISTINCT FROM 'org'::public.authz_scope_type
     OR (_rorg IS NOT NULL AND _rorg IS DISTINCT FROM _row.org_id)
     OR NOT public.has_org_role(_actor, _row.org_id, 'admin'::public.org_role)
     OR (TG_OP = 'UPDATE' AND OLD.org_id IS DISTINCT FROM NEW.org_id) THEN
    RAISE EXCEPTION 'forbidden: organization admins may assign only organization-scoped roles in their own organization'
      USING ERRCODE = '42501';
  END IF;

  -- An organisation admin may not grant, re-activate or re-point a role to themselves.
  IF TG_OP IN ('INSERT', 'UPDATE') AND _row.principal_id = _actor THEN
    RAISE EXCEPTION 'forbidden: organization admins may not assign roles to themselves'
      USING ERRCODE = '42501';
  END IF;
  RETURN _row;
END $function$;

CREATE OR REPLACE FUNCTION public.authz_assign_role(_principal uuid, _role_id uuid, _scope_type authz_scope_type DEFAULT 'global'::authz_scope_type, _scope_id uuid DEFAULT NULL::uuid, _org_id uuid DEFAULT NULL::uuid, _valid_until timestamp with time zone DEFAULT NULL::timestamp with time zone, _justification text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _binding_id uuid;
  _actor uuid := auth.uid();
  _platform_admin boolean;
  _role_scope public.authz_scope_type;
  _role_org uuid;
BEGIN
  IF _actor IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;

  _platform_admin := public.has_role(_actor, 'admin'::public.app_role)
    OR public.has_role(_actor, 'super_admin'::public.app_role);

  SELECT r.scope_type, r.org_id
  INTO _role_scope, _role_org
  FROM public.authz_roles r
  WHERE r.id = _role_id AND r.deleted_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'role not found';
  END IF;

  IF NOT _platform_admin AND (
    _org_id IS NULL
    OR _scope_type <> 'org'::public.authz_scope_type
    OR _scope_id IS DISTINCT FROM _org_id
    OR _role_scope <> 'org'::public.authz_scope_type
    OR (_role_org IS NOT NULL AND _role_org IS DISTINCT FROM _org_id)
    OR NOT public.has_org_role(_actor, _org_id, 'admin')
  ) THEN
    RAISE EXCEPTION 'forbidden: organization admins may assign only organization-scoped roles';
  END IF;

  IF NOT _platform_admin AND _principal = _actor THEN
    RAISE EXCEPTION 'forbidden: organization admins may not assign roles to themselves'
      USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.authz_role_conflicts c
    JOIN public.authz_role_bindings b ON b.role_id IN (c.role_a_id, c.role_b_id)
    WHERE b.principal_id = _principal AND b.revoked_at IS NULL
      AND (b.valid_until IS NULL OR b.valid_until > now())
      AND (c.role_a_id = _role_id OR c.role_b_id = _role_id)
  ) THEN
    RAISE EXCEPTION 'separation of duties: conflicting role assignment';
  END IF;

  INSERT INTO public.authz_role_bindings
    (principal_id, role_id, scope_type, scope_id, org_id, valid_until, assigned_by, justification)
  VALUES (_principal, _role_id, _scope_type, _scope_id, _org_id, _valid_until, _actor, _justification)
  ON CONFLICT (principal_type, principal_id, role_id, scope_type, scope_id)
  DO UPDATE SET revoked_at = NULL, valid_until = EXCLUDED.valid_until,
                justification = COALESCE(EXCLUDED.justification, public.authz_role_bindings.justification),
                assigned_by = EXCLUDED.assigned_by, updated_at = now()
  RETURNING id INTO _binding_id;
  RETURN _binding_id;
END
$function$;

-- 2. Agent schedules need an admin session with two-step verification -------
DROP POLICY IF EXISTS schedules_admin_all ON public.ai_agent_schedules;
CREATE POLICY schedules_admin_all ON public.ai_agent_schedules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

-- ---------------------------------------------------------------------------
-- Self-test as simulated users; all test data is rolled back
CREATE FUNCTION public._sec_val(_uid uuid, _role text, _aal text, _sql text) RETURNS text LANGUAGE plpgsql AS $fn$
DECLARE _me name := current_user; _r text;
BEGIN
  BEGIN
    PERFORM set_config('request.jwt.claims',
      json_build_object('sub', _uid, 'role', _role, 'aal', _aal)::text, true);
    EXECUTE format('set local role %I', _role);
    EXECUTE format('WITH q AS (%s) SELECT count(*)::text || '' '' || coalesce(min(q::text), '''') FROM q', _sql) INTO _r;
    _r := 'OK rows=' || _r;
  EXCEPTION WHEN OTHERS THEN
    _r := 'DENIED ' || SQLSTATE || ' ' || left(SQLERRM, 140);
  END;
  EXECUTE format('set local role %I', _me);
  PERFORM set_config('request.jwt.claims', '', true);
  RETURN _r;
END $fn$;

DO $do$
DECLARE
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'; -- admin
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user (organisation admin in the test)
  u2 uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6'; -- another ordinary user (viewer in the test)
  o1 uuid; rl uuid;
  ins_self text; ins_other text; sched text;
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    INSERT INTO public.orgs (slug, name) VALUES ('sectest-org-2e', 'Security test org') RETURNING id INTO o1;
    INSERT INTO public.org_memberships (org_id, user_id, role, accepted_at) VALUES (o1, u1, 'admin', now());
    INSERT INTO public.org_memberships (org_id, user_id, role, accepted_at) VALUES (o1, u2, 'viewer', now());
    INSERT INTO public.authz_roles (key, name, scope_type, org_id) VALUES ('sectest-role', 'Security test role', 'org', o1) RETURNING id INTO rl;

    ins_self := format('insert into public.authz_role_bindings (principal_id, role_id, scope_type, scope_id, org_id) values (%L, %L, ''org'', %L, %L) returning 1', u1, rl, o1, o1);
    ins_other := format('insert into public.authz_role_bindings (principal_id, role_id, scope_type, scope_id, org_id) values (%L, %L, ''org'', %L, %L) returning 1', u2, rl, o1, o1);
    sched := 'insert into public.ai_agent_schedules (agent_slug, name, cron_expression, input_template) values (''general-assistant'', ''sectest schedule'', ''0 0 1 1 *'', ''{}'') returning 1';

    -- Role assignments
    r := public._sec_val(u1, 'authenticated', 'aal1', ins_self);
    res := res || jsonb_build_object('id','B-1','what','organisation admin gives a role to themselves by writing the record directly','expect','rule_denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.authz_assign_role(%L, %L, ''org'', %L, %L)', u1, rl, o1, o1));
    res := res || jsonb_build_object('id','B-2','what','organisation admin gives a role to themselves through the assign function','expect','rule_denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', ins_self);
    res := res || jsonb_build_object('id','B-3','what','organisation viewer gives a role to someone','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', ins_other);
    res := res || jsonb_build_object('id','B-4','what','organisation admin gives a role to another member','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.authz_assign_role(%L, %L, ''org'', %L, %L) is not null', u2, rl, o1, o1));
    res := res || jsonb_build_object('id','B-5','what','organisation admin gives a role to another member through the assign function','expect','true','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.authz_role_bindings set principal_id = %L where role_id = %L and principal_id = %L returning 1', u1, rl, u2));
    res := res || jsonb_build_object('id','B-6','what','organisation admin re-points another member''s role to themselves','expect','rule_denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('select public.authz_assign_role(%L, %L, ''org'', %L, %L) is not null', ad, rl, o1, o1));
    res := res || jsonb_build_object('id','B-7','what','platform admin assigns a role (unchanged behaviour)','expect','true','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', ins_other);
    res := res || jsonb_build_object('id','B-8','what','signed-out visitor gives a role to someone','expect','denied','got',r);

    -- Agent schedules
    r := public._sec_val(ad, 'authenticated', 'aal1', sched);
    res := res || jsonb_build_object('id','S-1','what','admin without two-step verification creates an agent schedule','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', sched);
    res := res || jsonb_build_object('id','S-2','what','admin with two-step verification creates an agent schedule','expect','allowed','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select 1 from public.ai_agent_schedules');
    res := res || jsonb_build_object('id','S-3','what','admin without two-step verification reads agent schedules','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'update public.ai_agent_schedules set is_active = false returning 1');
    res := res || jsonb_build_object('id','S-4','what','admin without two-step verification switches a schedule off','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'delete from public.ai_agent_schedules returning 1');
    res := res || jsonb_build_object('id','S-5','what','admin without two-step verification deletes a schedule','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'select 1 from public.ai_agent_schedules');
    res := res || jsonb_build_object('id','S-6','what','admin with two-step verification reads agent schedules','expect','allowed','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'update public.ai_agent_schedules set is_active = false returning 1');
    res := res || jsonb_build_object('id','S-7','what','admin with two-step verification switches a schedule off','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal2', 'select 1 from public.ai_agent_schedules');
    res := res || jsonb_build_object('id','S-8','what','ordinary user with two-step verification reads agent schedules','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', 'select 1 from public.ai_agent_schedules');
    res := res || jsonb_build_object('id','S-9','what','signed-out visitor reads agent schedules','expect','denied','got',r);

    RAISE EXCEPTION 'undo test data' USING ERRCODE = 'TS001';
  EXCEPTION WHEN SQLSTATE 'TS001' THEN NULL;
  END;

  SELECT count(*) FILTER (WHERE ok), count(*) FILTER (WHERE NOT ok), string_agg(id || ': ' || got, ' | ') FILTER (WHERE NOT ok)
  INTO _passed, _failed, _bad
  FROM (
    SELECT e->>'id' AS id, e->>'got' AS got,
      CASE
        WHEN e->>'expect' = 'false' THEN e->>'got' = 'OK rows=1 (f)'
        WHEN e->>'expect' = 'true' THEN e->>'got' = 'OK rows=1 (t)'
        WHEN e->>'expect' = 'denied' THEN (e->>'got' LIKE 'DENIED%' OR e->>'got' LIKE 'OK rows=0 %')
        WHEN e->>'expect' = 'rule_denied' THEN (e->>'got' LIKE 'DENIED 42501%')
        ELSE (e->>'got' LIKE 'OK rows=%' AND e->>'got' NOT LIKE 'OK rows=0 %') END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'security self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('stage2e-scan-fixes-2026-12-16', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);
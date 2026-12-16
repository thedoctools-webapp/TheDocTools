DROP POLICY IF EXISTS "Admins manage agents" ON public.ai_agents;
CREATE POLICY "Admins manage agents" ON public.ai_agents
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

DROP POLICY IF EXISTS "Admins manage mcp servers" ON public.ai_mcp_servers;
CREATE POLICY "Admins manage mcp servers" ON public.ai_mcp_servers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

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
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    r := public._sec_val(ad, 'authenticated', 'aal1', 'update public.ai_agents set name = name returning 1');
    res := res || jsonb_build_object('id','A-1','what','admin without two-step verification edits an AI agent','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'update public.ai_agents set name = name returning 1');
    res := res || jsonb_build_object('id','A-2','what','admin with two-step verification edits an AI agent','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal2', 'update public.ai_agents set name = name returning 1');
    res := res || jsonb_build_object('id','A-3','what','ordinary user edits an AI agent','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'insert into public.ai_mcp_servers (slug, name, url) values (''sectest-mcp'', ''Security test'', ''https://example.com/mcp'') returning 1');
    res := res || jsonb_build_object('id','A-4','what','admin without two-step verification adds a tool server','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'insert into public.ai_mcp_servers (slug, name, url) values (''sectest-mcp'', ''Security test'', ''https://example.com/mcp'') returning 1');
    res := res || jsonb_build_object('id','A-5','what','admin with two-step verification adds a tool server','expect','allowed','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select 1 from public.ai_mcp_servers');
    res := res || jsonb_build_object('id','A-6','what','admin without two-step verification reads tool servers and their access tokens','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'select 1 from public.ai_mcp_servers');
    res := res || jsonb_build_object('id','A-7','what','admin with two-step verification reads tool servers','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal2', 'select 1 from public.ai_mcp_servers');
    res := res || jsonb_build_object('id','A-8','what','ordinary user reads tool servers','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', 'select 1 from public.ai_mcp_servers');
    res := res || jsonb_build_object('id','A-9','what','signed-out visitor reads tool servers','expect','denied','got',r);

    RAISE EXCEPTION 'undo test data' USING ERRCODE = 'TS001';
  EXCEPTION WHEN SQLSTATE 'TS001' THEN NULL;
  END;

  SELECT count(*) FILTER (WHERE ok), count(*) FILTER (WHERE NOT ok), string_agg(id || ': ' || got, ' | ') FILTER (WHERE NOT ok)
  INTO _passed, _failed, _bad
  FROM (
    SELECT e->>'id' AS id, e->>'got' AS got,
      CASE
        WHEN e->>'expect' = 'denied' THEN (e->>'got' LIKE 'DENIED%' OR e->>'got' LIKE 'OK rows=0 %')
        ELSE (e->>'got' LIKE 'OK rows=%' AND e->>'got' NOT LIKE 'OK rows=0 %') END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'security self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('stage2e-same-rule-sweep-2026-12-16', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);
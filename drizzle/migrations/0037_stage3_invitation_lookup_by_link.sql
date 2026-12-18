CREATE OR REPLACE FUNCTION public.get_workspace_invite(_token text)
RETURNS TABLE(id uuid, workspace_id uuid, invited_email text, role text, status text, invite_expires_at timestamp with time zone)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF _token IS NULL OR length(_token) < 32 OR length(_token) > 128 THEN RETURN; END IF;
  IF NOT public.visitor_request_allowed('workspace-invite-lookup', 30, 60) THEN RETURN; END IF;
  RETURN QUERY
    SELECT wm.id, wm.workspace_id, wm.invited_email, wm.role, wm.status, wm.invite_expires_at
    FROM public.workspace_members wm
    WHERE wm.invite_token = _token AND wm.status = 'pending' AND wm.invite_expires_at > now()
    LIMIT 1;
END $fn$;
REVOKE ALL ON FUNCTION public.get_workspace_invite(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_workspace_invite(text) TO anon, authenticated, service_role;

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
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc';
  u2 uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6';
  ws uuid := 'cef8b227-cfd9-4dc6-9dcc-d2c45d2748a9';
  good text := repeat('a1b2c3d4', 8); old text := repeat('e5f6a7b8', 8);
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    INSERT INTO public.workspace_members (workspace_id, invited_email, role, status, invite_token, invite_expires_at, invited_by)
      VALUES (ws, 'sectest1@example.com', 'member', 'pending', good, now() + interval '1 day', u1),
             (ws, 'sectest2@example.com', 'member', 'pending', old, now() - interval '1 day', u1);
    r := public._sec_val(NULL, 'anon', 'aal1', format('select invited_email from public.get_workspace_invite(%L)', good));
    res := res || jsonb_build_object('id','L-1','what','visitor with the invitation link sees the invitation','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select invited_email from public.get_workspace_invite(%L)', good));
    res := res || jsonb_build_object('id','L-2','what','signed-in person with the link sees the invitation','expect','allowed','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', format('select invited_email from public.get_workspace_invite(%L)', repeat('0', 64)));
    res := res || jsonb_build_object('id','L-3','what','visitor with a wrong link sees an invitation','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', format('select invited_email from public.get_workspace_invite(%L)', old));
    res := res || jsonb_build_object('id','L-4','what','visitor with an expired link sees the invitation','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', 'select invited_email from public.get_workspace_invite('''')');
    res := res || jsonb_build_object('id','L-5','what','visitor with an empty link sees an invitation','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', format('select 1 from public.workspace_members where invite_token = %L', good));
    res := res || jsonb_build_object('id','L-6','what','visitor reads the invitation straight from the members table','expect','denied','got',r);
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
  VALUES ('stage3-invitation-lookup-2026-12-18', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);
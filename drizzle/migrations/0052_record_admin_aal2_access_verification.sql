CREATE FUNCTION public._sec_val(_uid uuid, _role text, _aal text, _sql text)
RETURNS text
LANGUAGE plpgsql
AS $fn$
DECLARE
  _me name := current_user;
  _r text;
BEGIN
  BEGIN
    PERFORM set_config(
      'request.jwt.claims',
      json_build_object('sub', _uid, 'role', _role, 'aal', _aal)::text,
      true
    );
    EXECUTE format('set local role %I', _role);
    EXECUTE format(
      'WITH q AS (%s) SELECT count(*)::text || '' '' || coalesce(min(q::text), '''') FROM q',
      _sql
    ) INTO _r;
    _r := 'OK rows=' || _r;
  EXCEPTION WHEN OTHERS THEN
    _r := 'DENIED ' || SQLSTATE || ' ' || left(SQLERRM, 140);
  END;
  EXECUTE format('set local role %I', _me);
  PERFORM set_config('request.jwt.claims', '', true);
  RETURN _r;
END
$fn$;

DO $do$
DECLARE
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'::uuid;
  ordinary uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'::uuid;
  workspace uuid := '1ddf7d36-1c74-4494-aeeb-45baba6c4067'::uuid;
  res jsonb := '[]'::jsonb;
  r text;
  _passed int;
  _failed int;
  _bad text;
BEGIN
  r := public._sec_val(ad, 'authenticated', 'aal1', 'select public.has_role(''a4de4fdc-8498-4e93-8fe4-b4931f28859b''::uuid, ''admin''::public.app_role) as allowed');
  res := res || jsonb_build_object('id', 'MFA-1', 'what', 'administrator role at one factor', 'expect', 'false', 'got', r);

  r := public._sec_val(ad, 'authenticated', 'aal2', 'select public.has_role(''a4de4fdc-8498-4e93-8fe4-b4931f28859b''::uuid, ''admin''::public.app_role) as allowed');
  res := res || jsonb_build_object('id', 'MFA-2', 'what', 'administrator role at two factors', 'expect', 'true', 'got', r);

  r := public._sec_val(ordinary, 'authenticated', 'aal1', 'select public.has_role(''e538acde-53f3-48c6-9a78-21d7de56b4cc''::uuid, ''user''::public.app_role) as allowed');
  res := res || jsonb_build_object('id', 'MFA-3', 'what', 'ordinary user role at one factor', 'expect', 'true', 'got', r);

  r := public._sec_val(ad, 'authenticated', 'aal1', 'select public.workspace_manager_role(''1ddf7d36-1c74-4494-aeeb-45baba6c4067''::uuid) as role');
  res := res || jsonb_build_object('id', 'MFA-4', 'what', 'workspace owner at one factor', 'expect', 'null', 'got', r);

  r := public._sec_val(ad, 'authenticated', 'aal2', 'select public.workspace_manager_role(''1ddf7d36-1c74-4494-aeeb-45baba6c4067''::uuid) as role');
  res := res || jsonb_build_object('id', 'MFA-5', 'what', 'workspace owner at two factors', 'expect', 'owner', 'got', r);

  r := public._sec_val(ad, 'service_role', 'aal2', 'select public.has_role(''a4de4fdc-8498-4e93-8fe4-b4931f28859b''::uuid, ''admin''::public.app_role) as allowed');
  res := res || jsonb_build_object('id', 'MFA-6', 'what', 'service-side administrator role check', 'expect', 'true', 'got', r);

  SELECT
    count(*) FILTER (WHERE ok),
    count(*) FILTER (WHERE NOT ok),
    string_agg(id || ': ' || got, ' | ') FILTER (WHERE NOT ok)
  INTO _passed, _failed, _bad
  FROM (
    SELECT
      e->>'id' AS id,
      e->>'got' AS got,
      CASE e->>'expect'
        WHEN 'false' THEN e->>'got' LIKE 'OK rows=1 (f)%'
        WHEN 'true' THEN e->>'got' LIKE 'OK rows=1 (t)%'
        WHEN 'null' THEN e->>'got' LIKE 'OK rows=1 ()%'
        WHEN 'owner' THEN e->>'got' LIKE 'OK rows=1 (owner)%'
        ELSE false
      END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'administrator MFA self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;

  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('phase3-all-administrators-aal2-2026-12-23', _passed, _failed, res);
END
$do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);

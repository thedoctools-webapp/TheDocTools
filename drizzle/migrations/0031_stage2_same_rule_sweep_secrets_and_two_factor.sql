-- Signing keys: private key never leaves the server; key list needs a two-factor admin session
REVOKE ALL ON public.oauth_signing_keys FROM anon, authenticated;
GRANT SELECT (id, kid, alg, public_jwk, status, activated_at, retired_at, created_at, created_by)
  ON public.oauth_signing_keys TO authenticated;
DROP POLICY IF EXISTS "admins view signing keys" ON public.oauth_signing_keys;
CREATE POLICY "admins view signing keys" ON public.oauth_signing_keys
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

-- Site settings: the two-factor rule is the only write path; secret rows are never public
DROP POLICY IF EXISTS "admins manage settings" ON public.site_settings;
DROP POLICY IF EXISTS "public read public settings" ON public.site_settings;
DROP POLICY IF EXISTS "site_settings public read" ON public.site_settings;
CREATE POLICY "site_settings public read" ON public.site_settings
  FOR SELECT TO public
  USING ((is_public AND NOT is_secret) OR public.has_permission(auth.uid(), 'settings.manage'::text));

-- Tool AI settings and tool feature switches: writes need a two-factor admin session
DROP POLICY IF EXISTS tool_ai_admin_write ON public.tool_ai_configs;
CREATE POLICY tool_ai_admin_write ON public.tool_ai_configs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());
DROP POLICY IF EXISTS tool_flags_admin_write ON public.tool_feature_flags;
CREATE POLICY tool_flags_admin_write ON public.tool_feature_flags
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

-- Self-test as simulated users; all test data is rolled back
CREATE FUNCTION public._sec_run(_uid uuid, _aal text, _sql text) RETURNS text LANGUAGE plpgsql AS $fn$
DECLARE _n bigint;
BEGIN
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', _uid, 'role', 'authenticated', 'aal', _aal)::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    EXECUTE _sql;
    GET DIAGNOSTICS _n = ROW_COUNT;
    RETURN 'OK rows=' || _n;
  EXCEPTION WHEN OTHERS THEN
    RETURN 'DENIED ' || SQLSTATE || ' ' || left(SQLERRM, 140);
  END;
END $fn$;
GRANT EXECUTE ON FUNCTION public._sec_run(uuid, text, text) TO authenticated;

DO $do$
DECLARE
  _me name := current_user;
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'; -- admin
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    INSERT INTO public.oauth_signing_keys (kid, alg, public_jwk, private_key_pem, status)
      VALUES ('sectest-kid', 'ES256', '{}'::jsonb, 'not-a-real-key', 'retired');
    INSERT INTO public.site_settings (key, value, is_public, is_secret) VALUES
      ('sectest.secret', '"x"'::jsonb, true, true), ('sectest.public', '"y"'::jsonb, true, false);

    r := public._sec_run(ad, 'aal1', 'select kid from public.oauth_signing_keys');
    res := res || jsonb_build_object('id','K-1','what','admin without two-factor lists signing keys','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', 'select private_key_pem from public.oauth_signing_keys');
    res := res || jsonb_build_object('id','K-2','what','admin with two-factor reads the private signing key','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', 'select * from public.oauth_signing_keys');
    res := res || jsonb_build_object('id','K-3','what','admin with two-factor reads every field of a signing key','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', 'select id, kid, alg, status, activated_at, retired_at from public.oauth_signing_keys');
    res := res || jsonb_build_object('id','K-4','what','admin with two-factor lists signing keys (admin screen fields)','expect','allowed','got',r);
    r := public._sec_run(u1, 'aal2', 'select kid from public.oauth_signing_keys');
    res := res || jsonb_build_object('id','K-5','what','ordinary user lists signing keys','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', 'update public.oauth_signing_keys set status = ''retired''');
    res := res || jsonb_build_object('id','K-6','what','admin changes a signing key directly','expect','denied','got',r);

    r := public._sec_run(ad, 'aal1', 'update public.site_settings set is_public = is_public');
    res := res || jsonb_build_object('id','S-1','what','admin without two-factor changes site settings','expect','denied','got',r);
    r := public._sec_run(ad, 'aal1', 'select key from public.site_settings where key = ''sectest.secret''');
    res := res || jsonb_build_object('id','S-2','what','admin without two-factor reads a secret setting','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', 'select key from public.site_settings where key = ''sectest.secret''');
    res := res || jsonb_build_object('id','S-3','what','ordinary user reads a setting marked both public and secret','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', 'select key from public.site_settings where key = ''sectest.public''');
    res := res || jsonb_build_object('id','S-4','what','ordinary user reads a public setting','expect','allowed','got',r);
    r := public._sec_run(ad, 'aal2', 'select key from public.site_settings where key = ''sectest.secret''');
    res := res || jsonb_build_object('id','S-5','what','admin with two-factor reads a secret setting','expect','allowed','got',r);
    r := public._sec_run(ad, 'aal2', 'update public.site_settings set is_public = is_public where key = ''sectest.public''');
    res := res || jsonb_build_object('id','S-6','what','admin with two-factor changes a site setting','expect','allowed','got',r);
    r := public._sec_run(u1, 'aal2', 'update public.site_settings set is_public = is_public');
    res := res || jsonb_build_object('id','S-7','what','ordinary user changes site settings','expect','denied','got',r);

    r := public._sec_run(ad, 'aal1', 'insert into public.tool_ai_configs default values');
    res := res || jsonb_build_object('id','T-1','what','admin without two-factor adds a tool AI setting','expect','rule_denied','got',r);
    r := public._sec_run(ad, 'aal2', 'insert into public.tool_ai_configs default values');
    res := res || jsonb_build_object('id','T-2','what','admin with two-factor passes the access rule for tool AI settings (the empty test row is then refused for missing fields)','expect','rule_passed','got',r);
    r := public._sec_run(ad, 'aal1', format('insert into public.tool_feature_flags (tool_id, feature_flag_id) values (%L, %L)', gen_random_uuid(), gen_random_uuid()));
    res := res || jsonb_build_object('id','T-3','what','admin without two-factor adds a tool feature switch','expect','rule_denied','got',r);
    r := public._sec_run(ad, 'aal2', format('insert into public.tool_feature_flags (tool_id, feature_flag_id) values (%L, %L)', gen_random_uuid(), gen_random_uuid()));
    res := res || jsonb_build_object('id','T-4','what','admin with two-factor passes the access rule for tool feature switches (the test row is then refused for naming no real tool)','expect','rule_passed','got',r);

    EXECUTE format('set local role %I', _me);
    RAISE EXCEPTION 'undo test data' USING ERRCODE = 'TS001';
  EXCEPTION WHEN SQLSTATE 'TS001' THEN NULL;
  END;

  SELECT count(*) FILTER (WHERE ok), count(*) FILTER (WHERE NOT ok), string_agg(id || ': ' || got, ' | ') FILTER (WHERE NOT ok)
  INTO _passed, _failed, _bad
  FROM (
    SELECT e->>'id' AS id, e->>'got' AS got,
      CASE e->>'expect'
        WHEN 'denied' THEN (e->>'got' LIKE 'DENIED%' OR e->>'got' = 'OK rows=0')
        WHEN 'rule_denied' THEN (e->>'got' LIKE 'DENIED 42501%')
        WHEN 'rule_passed' THEN (e->>'got' LIKE 'OK rows=%' OR e->>'got' LIKE 'DENIED 23%')
        ELSE (e->>'got' LIKE 'OK rows=%' AND e->>'got' <> 'OK rows=0') END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'security self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('stage2-sweep-2026-12-15', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_run(uuid, text, text);
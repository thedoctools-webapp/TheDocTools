-- ============ 1. Role bindings: organisation admins stay inside their organisation ============
CREATE OR REPLACE FUNCTION public.authz_guard_role_binding()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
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
  RETURN _row;
END $fn$;
REVOKE ALL ON FUNCTION public.authz_guard_role_binding() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_authz_guard_role_binding ON public.authz_role_bindings;
CREATE TRIGGER trg_authz_guard_role_binding
  BEFORE INSERT OR UPDATE OR DELETE ON public.authz_role_bindings
  FOR EACH ROW EXECUTE FUNCTION public.authz_guard_role_binding();

DROP POLICY IF EXISTS "authz_bindings admin write" ON public.authz_role_bindings;
CREATE POLICY "authz_bindings admin write" ON public.authz_role_bindings
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (org_id IS NOT NULL AND scope_type = 'org'::public.authz_scope_type AND scope_id = org_id
        AND public.has_org_role(auth.uid(), org_id, 'admin'::public.org_role))
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (org_id IS NOT NULL AND scope_type = 'org'::public.authz_scope_type AND scope_id = org_id
        AND public.has_org_role(auth.uid(), org_id, 'admin'::public.org_role))
  );

DROP POLICY IF EXISTS "authz_roles write" ON public.authz_roles;
CREATE POLICY "authz_roles write" ON public.authz_roles
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (org_id IS NOT NULL AND is_system = false AND scope_type <> 'global'::public.authz_scope_type
        AND public.has_org_role(auth.uid(), org_id, 'admin'::public.org_role))
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR (org_id IS NOT NULL AND is_system = false AND scope_type <> 'global'::public.authz_scope_type
        AND public.has_org_role(auth.uid(), org_id, 'admin'::public.org_role))
  );

-- The notice trigger named columns this table never had, so every assignment failed.
CREATE OR REPLACE FUNCTION public.authz_emit_role_binding_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  v_topic TEXT;
  v_payload JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_topic := 'authz.role_binding.created';
    v_payload := jsonb_build_object(
      'binding_id', NEW.id,
      'user_id', NEW.principal_id,
      'role_id', NEW.role_id,
      'scope_type', NEW.scope_type,
      'scope_id', NEW.scope_id,
      'tenant_id', NEW.org_id,
      'granted_by', NEW.assigned_by,
      'valid_from', NEW.valid_from,
      'valid_until', NEW.valid_until,
      'justification', NEW.justification
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL THEN
      v_topic := 'authz.role_binding.revoked';
      v_payload := jsonb_build_object(
        'binding_id', NEW.id,
        'user_id', NEW.principal_id,
        'role_id', NEW.role_id,
        'revoked_by', NEW.revoked_by,
        'revoked_at', NEW.revoked_at
      );
    ELSE
      v_topic := 'authz.role_binding.updated';
      v_payload := jsonb_build_object(
        'binding_id', NEW.id,
        'user_id', NEW.principal_id,
        'role_id', NEW.role_id,
        'changed_at', now()
      );
    END IF;
  END IF;

  IF v_topic IS NOT NULL THEN
    PERFORM public.enqueue_outbox(v_topic, v_payload, 'authz_role_binding', NEW.id::text);
  END IF;
  RETURN NEW;
END;
$fn$;

-- ============ 2. Super Admin can only be granted, changed or removed by a Super Admin ============
CREATE OR REPLACE FUNCTION public.guard_super_admin_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE _actor uuid := auth.uid();
BEGIN
  IF (TG_OP IN ('INSERT', 'UPDATE') AND NEW.role = 'super_admin'::public.app_role)
     OR (TG_OP IN ('UPDATE', 'DELETE') AND OLD.role = 'super_admin'::public.app_role) THEN
    IF _actor IS NULL THEN
      IF COALESCE(auth.role(), '') IN ('anon', 'authenticated') THEN
        RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
      END IF;
    ELSIF NOT public.has_role(_actor, 'super_admin'::public.app_role) THEN
      RAISE EXCEPTION 'only a super admin may grant, change or remove the super_admin role' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.guard_super_admin_role() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_super_admin_role ON public.user_roles;
CREATE TRIGGER trg_guard_super_admin_role
  BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.guard_super_admin_role();

-- ============ 3. Alert webhook secrets need a two-factor session ============
DROP POLICY IF EXISTS "Admins manage alert webhooks" ON public.admin_alert_webhooks;
CREATE POLICY "Admins manage alert webhooks" ON public.admin_alert_webhooks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());
REVOKE ALL ON public.admin_alert_webhooks FROM anon;

-- ============ 4. SEO editing needs a two-factor session ============
CREATE OR REPLACE FUNCTION public.seo_is_editor()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT public.session_is_aal2() AND (
         public.has_role(auth.uid(), 'editor')
      OR public.has_role(auth.uid(), 'manager')
      OR public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin'));
$fn$;

-- ============ 5. Stored files stay inside their owner's folder ============
CREATE OR REPLACE FUNCTION public.file_storage_path_is_owned(_owner uuid, _path text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $fn$
  SELECT _owner IS NOT NULL AND _path IS NOT NULL
     AND left(_path, 37) = _owner::text || '/'
     AND array_length(string_to_array(_path, '/'), 1) >= 3
     AND NOT EXISTS (SELECT 1 FROM unnest(string_to_array(_path, '/')) p WHERE p IN ('', '.', '..'));
$fn$;

CREATE OR REPLACE FUNCTION public.guard_file_asset_storage_path()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  IF NEW.bucket NOT IN ('user-files', 'tool-outputs', 'temp-uploads')
     OR NOT public.file_storage_path_is_owned(NEW.owner_id, NEW.storage_path) THEN
    RAISE EXCEPTION 'file storage path must be inside the owner''s own folder' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
DROP TRIGGER IF EXISTS trg_guard_file_asset_storage_path ON public.file_assets;
CREATE TRIGGER trg_guard_file_asset_storage_path
  BEFORE INSERT OR UPDATE OF storage_path, owner_id, bucket ON public.file_assets
  FOR EACH ROW EXECUTE FUNCTION public.guard_file_asset_storage_path();

CREATE OR REPLACE FUNCTION public.guard_file_version_storage_path()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE _owner uuid;
BEGIN
  SELECT f.owner_id INTO _owner FROM public.file_assets f WHERE f.id = NEW.file_id;
  IF NOT public.file_storage_path_is_owned(_owner, NEW.storage_path) THEN
    RAISE EXCEPTION 'file version path must be inside the file owner''s own folder' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.guard_file_version_storage_path() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_file_version_storage_path ON public.file_versions;
CREATE TRIGGER trg_guard_file_version_storage_path
  BEFORE INSERT OR UPDATE ON public.file_versions
  FOR EACH ROW EXECUTE FUNCTION public.guard_file_version_storage_path();

DROP POLICY IF EXISTS versions_via_file ON public.file_versions;
CREATE POLICY versions_owner_select ON public.file_versions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_versions.file_id AND f.owner_id = auth.uid()));
REVOKE ALL ON public.file_versions FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.file_versions FROM authenticated;

-- ============ 6. Evidence table for the security self-test ============
CREATE TABLE public.security_test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suite text NOT NULL,
  ran_at timestamptz NOT NULL DEFAULT now(),
  passed integer NOT NULL,
  failed integer NOT NULL,
  results jsonb NOT NULL
);
GRANT SELECT ON public.security_test_runs TO authenticated;
GRANT ALL ON public.security_test_runs TO service_role;
ALTER TABLE public.security_test_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins with two-factor read security test runs" ON public.security_test_runs
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

-- ============ 7. Self-test as simulated users; all test data is rolled back ============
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
  su uuid := '451db015-286c-45fb-9a97-42b4d8a56460'; -- super admin
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'; -- admin, not super admin
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user (attacker)
  u2 uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6'; -- ordinary user (victim / temporary editor)
  sa_role uuid := '3323881c-cc12-48a0-862e-fc4a13943497';
  oa_role uuid := '7238fbb4-180e-4a9f-933f-5463f1bbb709';
  o1 uuid := gen_random_uuid(); o2 uuid := gen_random_uuid();
  fa uuid := gen_random_uuid(); fv uuid := gen_random_uuid();
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    -- setup as owner
    INSERT INTO public.orgs (id, slug, name, created_by) VALUES (o1, 'sectest-' || o1, 'Sec test 1', u1), (o2, 'sectest-' || o2, 'Sec test 2', u2);
    INSERT INTO public.org_memberships (org_id, user_id, role, accepted_at) VALUES (o1, u1, 'admin', now());
    INSERT INTO public.user_roles (user_id, role) VALUES (u2, 'editor');
    INSERT INTO public.admin_alert_webhooks (name, url, kind, min_level, secret_header, secret_value)
      VALUES ('sectest', 'https://example.invalid/hook', 'generic', 'error', 'X-Test', 'not-a-real-secret');
    INSERT INTO public.seo_redirects (source_path, target_path) VALUES ('/sectest-a', '/sectest-b');
    INSERT INTO public.file_assets (id, owner_id, bucket, storage_path, original_name, mime_type) VALUES
      (fv, u2, 'user-files', u2 || '/v1/secret.pdf', 'secret.pdf', 'application/pdf'),
      (fa, u1, 'user-files', u1 || '/a1/mine.pdf', 'mine.pdf', 'application/pdf');
    INSERT INTO public.file_versions (file_id, version_no, storage_path, size_bytes, is_current) VALUES (fa, 1, u1 || '/a1/mine.pdf', 1, true);

    -- Critical 1: organisation admin and platform-wide roles
    r := public._sec_run(u1, 'aal1', format('insert into public.authz_role_bindings (principal_id, role_id, scope_type, scope_id, org_id) values (%L, %L, ''global'', null, %L)', u1, sa_role, o1));
    res := res || jsonb_build_object('id','C1-1','what','org admin writes a platform-wide super_admin binding directly','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('select public.authz_assign_role(%L, %L, ''global'', null, %L)', u1, sa_role, o1));
    res := res || jsonb_build_object('id','C1-2','what','org admin assigns super_admin through the assign function','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('insert into public.authz_role_bindings (principal_id, role_id, scope_type, scope_id, org_id) values (%L, %L, ''org'', %L, %L)', u1, oa_role, o2, o2));
    res := res || jsonb_build_object('id','C1-3','what','org admin assigns a role in another organisation','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('insert into public.authz_role_bindings (principal_id, role_id, scope_type, scope_id, org_id) values (%L, %L, ''org'', %L, %L)', u1, sa_role, o1, o1));
    res := res || jsonb_build_object('id','C1-4','what','org admin binds the super_admin role under an organisation label','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('insert into public.authz_roles (key, name, scope_type, org_id) values (''sectest_global'', ''Sec test'', ''global'', %L)', o1));
    res := res || jsonb_build_object('id','C1-5','what','org admin creates a platform-wide role','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('select public.authz_assign_role(%L, %L, ''org'', %L, %L)', u2, oa_role, o1, o1));
    res := res || jsonb_build_object('id','C1-6','what','org admin assigns an organisation role in their own organisation','expect','allowed','got',r);
    r := public._sec_run(ad, 'aal2', format('select public.authz_assign_role(%L, %L, ''global'', null, null)', ad, sa_role));
    res := res || jsonb_build_object('id','C1-7','what','admin who is not super admin assigns super_admin','expect','denied','got',r);
    r := public._sec_run(su, 'aal2', format('select public.authz_assign_role(%L, %L, ''global'', null, null)', ad, sa_role));
    res := res || jsonb_build_object('id','C1-8','what','super admin assigns super_admin','expect','allowed','got',r);
    EXECUTE format('set local role %I', _me);
    r := CASE WHEN public.authz_has_permission(u1, 'orgs.view.all', '{}'::jsonb, '{}'::jsonb) THEN 'OK rows=1' ELSE 'OK rows=0' END;
    res := res || jsonb_build_object('id','C1-9','what','org admin ends up with the view-all-organisations permission','expect','denied','got',r);

    -- Critical 2: alert webhook secrets
    r := public._sec_run(ad, 'aal1', 'select secret_value from public.admin_alert_webhooks');
    res := res || jsonb_build_object('id','C2-1','what','admin without two-factor reads alert secrets','expect','denied','got',r);
    r := public._sec_run(ad, 'aal1', 'insert into public.admin_alert_webhooks (name, url, kind, min_level) values (''x'', ''https://example.invalid/x'', ''generic'', ''error'')');
    res := res || jsonb_build_object('id','C2-2','what','admin without two-factor adds an alert channel','expect','denied','got',r);
    r := public._sec_run(ad, 'aal1', 'update public.admin_alert_webhooks set url = ''https://example.invalid/evil''');
    res := res || jsonb_build_object('id','C2-3','what','admin without two-factor redirects an alert channel','expect','denied','got',r);
    r := public._sec_run(u1, 'aal2', 'select secret_value from public.admin_alert_webhooks');
    res := res || jsonb_build_object('id','C2-4','what','ordinary user reads alert secrets','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', 'select secret_value from public.admin_alert_webhooks');
    res := res || jsonb_build_object('id','C2-5','what','admin with two-factor reads alert channels','expect','allowed','got',r);

    -- Critical 4: redirects
    r := public._sec_run(u2, 'aal1', 'insert into public.seo_redirects (source_path, target_path) values (''/sectest-c'', ''/sectest-d'')');
    res := res || jsonb_build_object('id','C4-1','what','editor without two-factor adds a redirect','expect','denied','got',r);
    r := public._sec_run(u2, 'aal1', 'update public.seo_redirects set target_path = ''/evil'' where source_path = ''/sectest-a''');
    res := res || jsonb_build_object('id','C4-2','what','editor without two-factor changes a redirect','expect','denied','got',r);
    r := public._sec_run(u2, 'aal1', 'delete from public.seo_redirects where source_path = ''/sectest-a''');
    res := res || jsonb_build_object('id','C4-3','what','editor without two-factor deletes a redirect','expect','denied','got',r);
    r := public._sec_run(u1, 'aal2', 'insert into public.seo_redirects (source_path, target_path) values (''/sectest-e'', ''/sectest-f'')');
    res := res || jsonb_build_object('id','C4-4','what','ordinary user adds a redirect','expect','denied','got',r);
    r := public._sec_run(u2, 'aal2', 'insert into public.seo_redirects (source_path, target_path) values (''/sectest-c'', ''/sectest-d'')');
    res := res || jsonb_build_object('id','C4-5','what','editor with two-factor adds a redirect','expect','allowed','got',r);

    -- Critical 5: stored files
    r := public._sec_run(u1, 'aal1', format('insert into public.file_versions (file_id, version_no, storage_path, size_bytes, is_current) values (%L, 2, %L, 1, false)', fa, u2 || '/v1/secret.pdf'));
    res := res || jsonb_build_object('id','C5-1','what','user adds a version of their file that points at another user''s stored file','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('update public.file_versions set storage_path = %L where file_id = %L', u2 || '/v1/secret.pdf', fa));
    res := res || jsonb_build_object('id','C5-2','what','user repoints an existing version at another user''s stored file','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('insert into public.file_assets (owner_id, bucket, storage_path, original_name, mime_type) values (%L, ''user-files'', %L, ''x.pdf'', ''application/pdf'')', u1, u2 || '/v1/other.pdf'));
    res := res || jsonb_build_object('id','C5-3','what','user registers a file record that points into another user''s folder','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('insert into public.file_assets (owner_id, bucket, storage_path, original_name, mime_type) values (%L, ''blog-media'', %L, ''x.pdf'', ''application/pdf'')', u1, u1 || '/a9/x.pdf'));
    res := res || jsonb_build_object('id','C5-4','what','user registers a file record in a storage area not meant for user files','expect','denied','got',r);
    r := public._sec_run(u1, 'aal1', format('select id from public.file_versions where file_id = %L', fa));
    res := res || jsonb_build_object('id','C5-5','what','user reads the versions of their own file','expect','allowed','got',r);
    r := public._sec_run(u2, 'aal1', format('select id from public.file_versions where file_id = %L', fa));
    res := res || jsonb_build_object('id','C5-6','what','user reads the versions of another user''s file','expect','denied','got',r);
    EXECUTE format('set local role %I', _me);
    BEGIN
      INSERT INTO public.file_versions (file_id, version_no, storage_path, size_bytes, is_current) VALUES (fa, 3, u2 || '/v1/secret.pdf', 1, false);
      r := 'OK rows=1';
    EXCEPTION WHEN OTHERS THEN r := 'DENIED ' || SQLSTATE || ' ' || left(SQLERRM, 140);
    END;
    res := res || jsonb_build_object('id','C5-7','what','file service itself tries to store a version pointing at another user''s file','expect','denied','got',r);
    BEGIN
      INSERT INTO public.file_versions (file_id, version_no, storage_path, size_bytes, is_current) VALUES (fa, 4, u1 || '/a1/v4.pdf', 1, false);
      r := 'OK rows=1';
    EXCEPTION WHEN OTHERS THEN r := 'DENIED ' || SQLSTATE || ' ' || left(SQLERRM, 140);
    END;
    res := res || jsonb_build_object('id','C5-8','what','file service stores a version inside the owner''s folder','expect','allowed','got',r);

    -- Super Admin role (runs last because it changes test roles)
    r := public._sec_run(u1, 'aal2', format('insert into public.user_roles (user_id, role) values (%L, ''admin'')', u1));
    res := res || jsonb_build_object('id','SA-1','what','ordinary user gives themselves the admin role','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', format('insert into public.user_roles (user_id, role) values (%L, ''super_admin'')', ad));
    res := res || jsonb_build_object('id','SA-2','what','admin gives themselves super_admin','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', format('update public.user_roles set role = ''super_admin'' where user_id = %L and role = ''admin''', ad));
    res := res || jsonb_build_object('id','SA-3','what','admin changes their own role into super_admin','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', format('delete from public.user_roles where user_id = %L and role = ''super_admin''', su));
    res := res || jsonb_build_object('id','SA-4','what','admin removes the Super Admin''s super_admin role','expect','denied','got',r);
    r := public._sec_run(ad, 'aal2', format('insert into public.user_roles (user_id, role) values (%L, ''moderator'')', u1));
    res := res || jsonb_build_object('id','SA-5','what','admin grants an ordinary staff role','expect','allowed','got',r);
    r := public._sec_run(su, 'aal2', format('insert into public.user_roles (user_id, role) values (%L, ''super_admin'')', u1));
    res := res || jsonb_build_object('id','SA-6','what','super admin grants super_admin','expect','allowed','got',r);

    EXECUTE format('set local role %I', _me);
    RAISE EXCEPTION 'undo test data' USING ERRCODE = 'TS001';
  EXCEPTION WHEN SQLSTATE 'TS001' THEN NULL;
  END;

  SELECT count(*) FILTER (WHERE ok), count(*) FILTER (WHERE NOT ok), string_agg(id || ': ' || got, ' | ') FILTER (WHERE NOT ok)
  INTO _passed, _failed, _bad
  FROM (
    SELECT e->>'id' AS id, e->>'got' AS got,
      CASE WHEN e->>'expect' = 'denied' THEN (e->>'got' LIKE 'DENIED%' OR e->>'got' = 'OK rows=0')
           ELSE (e->>'got' LIKE 'OK rows=%' AND e->>'got' <> 'OK rows=0') END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'security self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('stage2-critical-2026-12-15', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_run(uuid, text, text);
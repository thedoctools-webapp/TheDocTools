-- Stage 2B: remaining scan warnings. Each rule is followed by a self-test that
-- acts as simulated users; all test data is rolled back.

-- 1. Asking about ANOTHER person's roles, permissions or memberships --------
-- Allowed for: the person themselves, server code, platform admins, and (for
-- organisation or workspace questions) members of that same group.
CREATE OR REPLACE FUNCTION public.can_inspect_user(_target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT coalesce(_target = auth.uid(), false)
      OR coalesce(auth.role(), 'service_role') NOT IN ('authenticated', 'anon')
      OR EXISTS (SELECT 1 FROM public.user_roles ur
                 WHERE ur.user_id = auth.uid() AND ur.role IN ('admin'::public.app_role, 'super_admin'::public.app_role));
$fn$;
REVOKE ALL ON FUNCTION public.can_inspect_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_inspect_user(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.can_inspect_org_user(_target uuid, _org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_user(_target)
      OR EXISTS (SELECT 1 FROM public.org_memberships m WHERE m.org_id = _org AND m.user_id = auth.uid());
$fn$;
REVOKE ALL ON FUNCTION public.can_inspect_org_user(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_inspect_org_user(uuid, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$fn$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _slug text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public', 'pg_temp' AS $fn$
DECLARE
  _staff CONSTANT text[] := ARRAY[
    'admin.access','users.view','users.manage','roles.assign','permissions.manage',
    'tools.manage','categories.manage','content.edit','content.review','content.publish',
    'personas.manage','media.manage','blog.publish','blog.moderate','seo.manage',
    'analytics.view','audit.view','system.view','billing.manage','settings.manage',
    'flags.manage','compliance.manage','support.tickets','growth.view','email.manage',
    'ai.manage','docs.manage'
  ];
BEGIN
  IF NOT public.can_inspect_user(_user_id) THEN
    RETURN false;
  END IF;

  IF _slug = ANY(_staff) AND NOT public.session_is_aal2() THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role::text
    WHERE ur.user_id = _user_id
      AND rp.permission_slug = _slug
  );
END;
$fn$;

CREATE OR REPLACE FUNCTION public.has_org_role(_user uuid, _org uuid, _role org_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_org_user(_user, _org) AND EXISTS (SELECT 1 FROM public.org_memberships
    WHERE user_id = _user AND org_id = _org AND role = _role AND accepted_at IS NOT NULL)
$fn$;

CREATE OR REPLACE FUNCTION public.is_org_member(_user uuid, _org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_org_user(_user, _org)
     AND EXISTS (SELECT 1 FROM public.org_memberships WHERE user_id = _user AND org_id = _org);
$fn$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user uuid, _org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_org_user(_user, _org)
     AND EXISTS (SELECT 1 FROM public.org_memberships WHERE user_id = _user AND org_id = _org
                 AND role IN ('owner'::org_role, 'admin'::org_role));
$fn$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(_workspace_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT (public.can_inspect_user(_user_id)
          OR EXISTS (SELECT 1 FROM public.workspace_members me
                     WHERE me.workspace_id = _workspace_id AND me.user_id = auth.uid() AND me.status = 'active'))
     AND EXISTS (SELECT 1 FROM public.workspace_members
                 WHERE workspace_id = _workspace_id AND user_id = _user_id AND status = 'active')
$fn$;

CREATE OR REPLACE FUNCTION public.user_workspace_ids(_user_id uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT workspace_id
  FROM public.workspace_members
  WHERE user_id = _user_id AND status = 'active'
    AND public.can_inspect_user(_user_id)
$fn$;

CREATE OR REPLACE FUNCTION public.cs_is_agent(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT public.can_inspect_user(_user_id) AND (
         EXISTS (SELECT 1 FROM public.cs_agents a WHERE a.user_id = _user_id AND a.is_active)
      OR public.has_role(_user_id, 'admin')
      OR public.has_role(_user_id, 'super_admin')
      OR public.has_role(_user_id, 'support')
      OR public.has_role(_user_id, 'moderator'));
$fn$;

-- 2. System events: a browser sign-in may only emit them when it is staff ----
CREATE OR REPLACE FUNCTION public.emit_service_event(_event_name text, _aggregate_type text DEFAULT NULL::text, _aggregate_id text DEFAULT NULL::text, _payload jsonb DEFAULT '{}'::jsonb, _actor_id uuid DEFAULT NULL::uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  _id UUID;
  _actor UUID;
BEGIN
  IF coalesce(auth.role(), 'service_role') = 'service_role' THEN
    _actor := COALESCE(_actor_id, auth.uid());
  ELSE
    _actor := auth.uid();
    IF _actor IS NULL THEN
      RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _actor
        AND ur.role::text IN ('admin','super_admin','moderator','manager','editor','content_editor','author',
                              'support','billing_manager','marketing_manager','ai_manager','seo_specialist','growth_marketing')
    ) THEN
      RAISE EXCEPTION 'system events can only be emitted by staff' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.service_events (event_name, aggregate_type, aggregate_id, actor_id, payload)
  VALUES (_event_name, _aggregate_type, _aggregate_id, _actor, COALESCE(_payload, '{}'::jsonb))
  RETURNING id INTO _id;

  PERFORM public.enqueue_outbox(
    _event_name,
    jsonb_build_object(
      'event_id', _id,
      'event_name', _event_name,
      'aggregate_type', _aggregate_type,
      'aggregate_id', _aggregate_id,
      'actor_id', _actor,
      'payload', COALESCE(_payload, '{}'::jsonb)
    ),
    _aggregate_type,
    _aggregate_id
  );

  RETURN _id;
END;
$fn$;

-- 3. Webhook endpoints are written only by the webhook service (it verifies the address)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.wh_subscriptions FROM anon, authenticated;

-- 4. A user cannot register a file as already scanned -----------------------
CREATE OR REPLACE FUNCTION public.stamp_user_file_asset_scan_state()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public', 'pg_temp' AS $fn$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') THEN
    NEW.virus_scan_status := 'pending';
  END IF;
  RETURN NEW;
END;
$fn$;
DROP TRIGGER IF EXISTS trg_stamp_user_file_asset_scan_state ON public.file_assets;
CREATE TRIGGER trg_stamp_user_file_asset_scan_state BEFORE INSERT ON public.file_assets
  FOR EACH ROW EXECUTE FUNCTION public.stamp_user_file_asset_scan_state();

-- 5. Nobody approves a workflow run they started ----------------------------
CREATE OR REPLACE FUNCTION public.guard_workflow_self_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE _owner uuid; _decider uuid;
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF auth.role() IN ('anon', 'authenticated') THEN
      NEW.decided_by := auth.uid();
    END IF;
    IF NEW.status = 'approved' THEN
      SELECT user_id INTO _owner FROM public.ai_workflow_runs WHERE id = NEW.run_id;
      _decider := coalesce(NEW.decided_by, auth.uid());
      IF _owner IS NOT NULL AND _decider IS NOT NULL AND _owner = _decider THEN
        RAISE EXCEPTION 'the person who started a workflow run cannot approve it' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.guard_workflow_self_approval() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_workflow_self_approval ON public.ai_workflow_approvals;
CREATE TRIGGER trg_guard_workflow_self_approval BEFORE UPDATE ON public.ai_workflow_approvals
  FOR EACH ROW EXECUTE FUNCTION public.guard_workflow_self_approval();

-- 6. Test results are not readable by visitors ------------------------------
REVOKE ALL ON public.security_test_runs FROM anon;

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
  su uuid := '451db015-286c-45fb-9a97-42b4d8a56460'; -- super admin
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'; -- admin
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user
  u2 uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6'; -- another ordinary user
  post uuid; o1 uuid; w1 uuid; wh uuid; def uuid; run uuid; a1 uuid; a2 uuid; a3 uuid; a4 uuid; fa uuid; ak uuid; cm uuid;
  perm_base boolean;
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    SELECT id INTO post FROM public.blog_posts ORDER BY created_at LIMIT 1;
    perm_base := public.has_permission(ad, 'admin.access');
    INSERT INTO public.orgs (slug, name) VALUES ('sectest-org', 'Security test org') RETURNING id INTO o1;
    INSERT INTO public.org_memberships (org_id, user_id, role, accepted_at) VALUES (o1, u1, 'admin', now());
    INSERT INTO public.workspaces (name, owner_id) VALUES ('Security test workspace', u1) RETURNING id INTO w1;
    INSERT INTO public.workspace_members (workspace_id, user_id, role, status)
      SELECT w1, u1, 'owner', 'active'
      WHERE NOT EXISTS (SELECT 1 FROM public.workspace_members WHERE workspace_id = w1 AND user_id = u1);
    UPDATE public.workspace_members SET status = 'active' WHERE workspace_id = w1 AND user_id = u1;
    INSERT INTO public.wh_subscriptions (org_id, url) VALUES (o1, 'https://example.com/sectest') RETURNING id INTO wh;
    INSERT INTO public.ai_workflow_definitions (slug, name) VALUES ('sectest-flow', 'Security test flow') RETURNING id INTO def;
    INSERT INTO public.ai_workflow_runs (definition_id, user_id) VALUES (def, u1) RETURNING id INTO run;
    INSERT INTO public.ai_workflow_approvals (run_id, node_key, approver_id) VALUES (run, 'n1', u1) RETURNING id INTO a1;
    INSERT INTO public.ai_workflow_approvals (run_id, node_key, approver_id) VALUES (run, 'n2', u2) RETURNING id INTO a2;
    INSERT INTO public.ai_workflow_approvals (run_id, node_key, approver_id) VALUES (run, 'n3', u1) RETURNING id INTO a3;
    INSERT INTO public.ai_workflow_approvals (run_id, node_key) VALUES (run, 'n4') RETURNING id INTO a4;
    INSERT INTO public.api_keys (user_id, name, prefix, key_hash) VALUES (u1, 'sectest', 'sectest_k1', 'sectest-hash') RETURNING id INTO ak;

    -- Roles and permissions of other people
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.has_role(%L, ''super_admin'')', su));
    res := res || jsonb_build_object('id','R-1','what','ordinary user asks whether the Super Admin holds the super_admin role','expect','false','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.has_role(%L, ''admin'')', ad));
    res := res || jsonb_build_object('id','R-2','what','ordinary user asks whether another account is an admin','expect','false','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', format('select public.has_role(%L, ''admin'')', su));
    res := res || jsonb_build_object('id','R-3','what','signed-out visitor asks whether an account is an admin','expect','false','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.has_role(%L, ''user'')', u1));
    res := res || jsonb_build_object('id','R-4','what','ordinary user asks about their own role','expect','true','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('select public.has_role(%L, ''super_admin'')', su));
    res := res || jsonb_build_object('id','R-5','what','admin asks whether another account is Super Admin','expect','true','got',r);
    r := public._sec_val(NULL, 'service_role', 'aal1', format('select public.has_role(%L, ''super_admin'')', su));
    res := res || jsonb_build_object('id','R-6','what','server code checks an account''s role','expect','true','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal2', format('select public.has_permission(%L, ''admin.access'')', ad));
    res := res || jsonb_build_object('id','R-7','what','ordinary user asks whether an admin holds the admin-access permission','expect','false','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', format('select public.has_permission(%L, ''admin.access'')', ad));
    res := res || jsonb_build_object('id','R-8','what','admin with two-factor checks their own admin-access permission','expect', CASE WHEN perm_base THEN 'true' ELSE 'false' END,'got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('select public.has_permission(%L, ''admin.access'')', ad));
    res := res || jsonb_build_object('id','R-9','what','admin without two-factor checks their own admin-access permission','expect','false','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select role from public.user_roles where user_id = %L', u1));
    res := res || jsonb_build_object('id','R-10','what','ordinary user reads their own roles','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select role from public.user_roles where user_id = %L', su));
    res := res || jsonb_build_object('id','R-11','what','ordinary user reads the Super Admin''s roles','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select 1 from public.newsletter_subscribers');
    res := res || jsonb_build_object('id','R-12','what','admin still reads an admin-only list (rule that uses the role check)','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select 1 from public.newsletter_subscribers');
    res := res || jsonb_build_object('id','R-13','what','ordinary user reads the same admin-only list','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.cs_is_agent(%L)', ad));
    res := res || jsonb_build_object('id','R-14','what','ordinary user asks whether another account is support staff','expect','false','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('select public.cs_is_agent(%L)', ad));
    res := res || jsonb_build_object('id','R-15','what','admin asks whether they are support staff','expect','true','got',r);

    -- Organisation and workspace membership of other people
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select public.is_org_member(%L, %L)', u1, o1));
    res := res || jsonb_build_object('id','O-1','what','outsider asks whether a user belongs to an organisation','expect','false','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select public.has_org_role(%L, %L, ''admin'')', u1, o1));
    res := res || jsonb_build_object('id','O-2','what','outsider asks for a user''s role in an organisation','expect','false','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select public.is_org_admin(%L, %L)', u1, o1));
    res := res || jsonb_build_object('id','O-3','what','outsider asks whether a user administers an organisation','expect','false','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.is_org_member(%L, %L)', u1, o1));
    res := res || jsonb_build_object('id','O-4','what','member asks about their own organisation membership','expect','true','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.has_org_role(%L, %L, ''admin'')', u1, o1));
    res := res || jsonb_build_object('id','O-5','what','organisation admin checks their own role','expect','true','got',r);
    INSERT INTO public.org_memberships (org_id, user_id, role, accepted_at) VALUES (o1, u2, 'viewer', now());
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select public.is_org_admin(%L, %L)', u1, o1));
    res := res || jsonb_build_object('id','O-6','what','fellow member of the same organisation asks who administers it','expect','true','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('select public.is_org_member(%L, %L)', u1, o1));
    res := res || jsonb_build_object('id','O-7','what','platform admin asks whether a user belongs to an organisation','expect','true','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select public.is_workspace_member(%L, %L)', w1, u1));
    res := res || jsonb_build_object('id','W-1','what','outsider asks whether a user belongs to a workspace','expect','false','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select public.is_workspace_member(%L, %L)', w1, u1));
    res := res || jsonb_build_object('id','W-2','what','member asks about their own workspace membership','expect','true','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('select w from public.user_workspace_ids(%L) w where w = %L', u1, w1));
    res := res || jsonb_build_object('id','W-3','what','outsider lists another user''s workspaces','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select w from public.user_workspace_ids(%L) w where w = %L', u1, w1));
    res := res || jsonb_build_object('id','W-4','what','user lists their own workspaces','expect','allowed','got',r);

    -- System events
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select public.emit_service_event(''sectest.forged'', ''x'', ''1'', ''{}''::jsonb)');
    res := res || jsonb_build_object('id','E-1','what','ordinary user emits a system event','expect','rule_denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', 'select public.emit_service_event(''sectest.forged'', ''x'', ''1'', ''{}''::jsonb)');
    res := res || jsonb_build_object('id','E-2','what','signed-out visitor emits a system event','expect','rule_denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select public.emit_service_event(''sectest.staff'', ''x'', ''1'', ''{}''::jsonb)');
    res := res || jsonb_build_object('id','E-3','what','admin passes the staff rule for system events (the event store itself is missing, an existing defect, so nothing is written)','expect','rule_passed','got',r);

    -- Webhook endpoints
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.wh_subscriptions set status = ''active'', verified_at = now() where id = %L returning 1', wh));
    res := res || jsonb_build_object('id','H-1','what','organisation admin marks their own webhook endpoint as verified directly','expect','rule_denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('insert into public.wh_subscriptions (org_id, url, status, verified_at) values (%L, ''https://example.com/x'', ''active'', now()) returning 1', o1));
    res := res || jsonb_build_object('id','H-2','what','organisation admin adds an already-verified webhook endpoint directly','expect','rule_denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('select 1 from public.wh_subscriptions where id = %L', wh));
    res := res || jsonb_build_object('id','H-3','what','organisation member still sees their organisation''s webhook endpoints','expect','allowed','got',r);

    -- Files
    r := public._sec_val(u1, 'authenticated', 'aal1', format('insert into public.file_assets (owner_id, bucket, storage_path, original_name, mime_type, virus_scan_status) values (%L, ''user-files'', %L, ''a.pdf'', ''application/pdf'', ''clean'') returning virus_scan_status', u1, u1::text || '/sectest/a.pdf'));
    res := res || jsonb_build_object('id','F-1','what','user registers a file as already scanned clean','expect','value:pending','got',r);
    SELECT id INTO fa FROM public.file_assets WHERE storage_path = u1::text || '/sectest/a.pdf';
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.file_assets set virus_scan_status = ''clean'' where id = %L returning 1', fa));
    res := res || jsonb_build_object('id','F-2','what','user marks their own file as scanned clean afterwards','expect','denied','got',r);
    r := public._sec_val(NULL, 'service_role', 'aal1', format('update public.file_assets set virus_scan_status = ''clean'' where id = %L returning virus_scan_status', fa));
    res := res || jsonb_build_object('id','F-3','what','file scanner marks the file clean','expect','value:clean','got',r);

    -- Workflow approvals
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.ai_workflow_approvals set status = ''approved'' where id = %L returning 1', a1));
    res := res || jsonb_build_object('id','A-1','what','user approves a step of a run they started themselves','expect','rule_denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.ai_workflow_approvals set status = ''approved'' where id = %L returning 1', a2));
    res := res || jsonb_build_object('id','A-2','what','a different assigned approver approves a step','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.ai_workflow_approvals set status = ''rejected'' where id = %L returning 1', a3));
    res := res || jsonb_build_object('id','A-3','what','user rejects a step of their own run','expect','allowed','got',r);
    r := public._sec_val(NULL, 'service_role', 'aal1', format('update public.ai_workflow_approvals set status = ''approved'', decided_by = %L where id = %L returning 1', u1, a4));
    res := res || jsonb_build_object('id','A-4','what','approval service records the run''s own starter as approver','expect','rule_denied','got',r);
    r := public._sec_val(NULL, 'service_role', 'aal1', format('update public.ai_workflow_approvals set status = ''approved'', decided_by = %L where id = %L returning 1', u2, a4));
    res := res || jsonb_build_object('id','A-5','what','approval service records a different person as approver','expect','allowed','got',r);

    -- Earlier guards, now attack-tested. The new-comment notice is switched off for the test only
    -- (undone with the test data): it fails today because the posts' authors are not accounts.
    ALTER TABLE public.blog_comments DISABLE TRIGGER trg_notify_new_blog_comment;
    r := public._sec_val(u1, 'authenticated', 'aal1', format('insert into public.blog_comments (post_id, user_id, body, status) values (%L, %L, ''sectest'', ''approved'') returning status', post, u1));
    res := res || jsonb_build_object('id','B-1','what','user posts a comment already marked approved','expect','value:pending','got',r);
    SELECT id INTO cm FROM public.blog_comments WHERE user_id = u1 AND body = 'sectest';
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.blog_comments set status = ''approved'' where id = %L returning status', cm));
    res := res || jsonb_build_object('id','B-2','what','user approves their own comment afterwards','expect','value:pending','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.blog_comments set status = ''approved'', body = ''edited'' where id = %L returning status', cm));
    res := res || jsonb_build_object('id','B-3','what','user edits their comment and marks it approved in the same change','expect','value:pending','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', format('update public.blog_comments set status = ''approved'' where id = %L returning status', cm));
    res := res || jsonb_build_object('id','B-4','what','admin approves the comment','expect','value:approved','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.api_keys set rate_limit_per_min = 99999, scopes = array[''admin''] where id = %L returning rate_limit_per_min', ak));
    res := res || jsonb_build_object('id','K-1','what','user raises the request limit and scope of their own API key','expect','value:60','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.api_keys set name = ''renamed'' where id = %L returning name', ak));
    res := res || jsonb_build_object('id','K-2','what','user renames their own API key','expect','value:renamed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('insert into public.ai_runs (user_id, model, created_at) values (%L, ''sectest'', now() - interval ''3 days'') returning (created_at > now() - interval ''1 minute'')', u1));
    res := res || jsonb_build_object('id','L-1','what','user back-dates a run record so it falls outside the daily limit','expect','value:t','got',r);

    -- Test results table
    r := public._sec_val(NULL, 'anon', 'aal1', 'select 1 from public.security_test_runs');
    res := res || jsonb_build_object('id','T-1','what','signed-out visitor reads the security test results','expect','denied','got',r);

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
        WHEN e->>'expect' = 'rule_passed' THEN (e->>'got' LIKE 'OK rows=1 %' OR (e->>'got' LIKE 'DENIED %' AND e->>'got' NOT LIKE 'DENIED 42501%'))
        WHEN e->>'expect' LIKE 'value:%' THEN e->>'got' = 'OK rows=1 (' || substr(e->>'expect', 7) || ')'
        ELSE (e->>'got' LIKE 'OK rows=%' AND e->>'got' NOT LIKE 'OK rows=0 %') END AS ok
    FROM jsonb_array_elements(res) e
  ) t;

  IF _failed > 0 THEN
    RAISE EXCEPTION 'security self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('stage2b-warnings-2026-12-15', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);

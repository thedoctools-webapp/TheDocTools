-- 1. Workspace members: rules that do not look up their own table
CREATE OR REPLACE FUNCTION public.workspace_manager_role(_workspace_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  SELECT role FROM public.workspace_members
  WHERE workspace_id = _workspace_id AND user_id = auth.uid()
    AND status = 'active' AND role IN ('owner','admin')
  LIMIT 1
$fn$;
REVOKE ALL ON FUNCTION public.workspace_manager_role(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_manager_role(uuid) TO authenticated, service_role;

-- Accepting an invitation is called by the signed-in invitee; it checks the token and the invitee's own email.
GRANT EXECUTE ON FUNCTION public.accept_workspace_invite(text) TO authenticated;

DROP POLICY IF EXISTS "Owners/admins can insert members" ON public.workspace_members;
DROP POLICY IF EXISTS "Owners/admins can update members" ON public.workspace_members;
DROP POLICY IF EXISTS "Owners/admins can delete members" ON public.workspace_members;

CREATE POLICY "Owners/admins can update members" ON public.workspace_members
  FOR UPDATE TO authenticated
  USING (public.workspace_manager_role(workspace_id) IS NOT NULL)
  WITH CHECK (public.workspace_manager_role(workspace_id) IS NOT NULL);
CREATE POLICY "Owners/admins can delete members" ON public.workspace_members
  FOR DELETE TO authenticated
  USING (public.workspace_manager_role(workspace_id) IS NOT NULL);

CREATE OR REPLACE FUNCTION public.guard_workspace_member_change()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $fn$
DECLARE _mine text;
BEGIN
  -- Server-side code (invitation handler, invite acceptance) is not a browser role.
  IF current_user NOT IN ('authenticated', 'anon') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  _mine := public.workspace_manager_role(OLD.workspace_id);
  IF _mine IS NULL THEN
    RAISE EXCEPTION 'only workspace owners or admins may change members' USING ERRCODE = '42501';
  END IF;
  IF OLD.user_id IS NOT NULL AND OLD.user_id = auth.uid() THEN
    RAISE EXCEPTION 'you cannot change your own membership' USING ERRCODE = '42501';
  END IF;
  IF OLD.role = 'owner' THEN
    RAISE EXCEPTION 'the workspace owner cannot be changed or removed' USING ERRCODE = '42501';
  END IF;
  IF _mine <> 'owner' AND OLD.role = 'admin' THEN
    RAISE EXCEPTION 'only the owner may change an admin' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  IF NEW.role = 'owner' THEN
    RAISE EXCEPTION 'ownership cannot be granted here' USING ERRCODE = '42501';
  END IF;
  IF _mine <> 'owner' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'only the owner may change roles' USING ERRCODE = '42501';
  END IF;
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.invited_email IS DISTINCT FROM OLD.invited_email OR NEW.invite_token IS DISTINCT FROM OLD.invite_token
     OR NEW.invite_expires_at IS DISTINCT FROM OLD.invite_expires_at OR NEW.invited_by IS DISTINCT FROM OLD.invited_by THEN
    RAISE EXCEPTION 'only the role or removal of a member can be changed' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'removed' THEN
    RAISE EXCEPTION 'a membership can only be removed, not activated, here' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS guard_workspace_member_change ON public.workspace_members;
CREATE TRIGGER guard_workspace_member_change BEFORE UPDATE OR DELETE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_workspace_member_change();

-- 2. Subscriptions and invoices: only current members
DROP POLICY IF EXISTS "subs own or workspace read" ON public.subscriptions;
CREATE POLICY "subs own or workspace read" ON public.subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR (workspace_id IS NOT NULL AND workspace_id IN (SELECT public.user_workspace_ids(auth.uid())))
    OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role));
DROP POLICY IF EXISTS "invoices own read" ON public.invoices;
CREATE POLICY "invoices own read" ON public.invoices FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR (workspace_id IS NOT NULL AND workspace_id IN (SELECT public.user_workspace_ids(auth.uid())))
    OR public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role));

-- 3. Payouts: nobody settles their own
DROP POLICY IF EXISTS "No own payout insert" ON public.developer_payouts;
DROP POLICY IF EXISTS "No own payout update" ON public.developer_payouts;
DROP POLICY IF EXISTS "No own payout delete" ON public.developer_payouts;
CREATE POLICY "No own payout insert" ON public.developer_payouts AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (developer_id IS DISTINCT FROM auth.uid());
CREATE POLICY "No own payout update" ON public.developer_payouts AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (developer_id IS DISTINCT FROM auth.uid()) WITH CHECK (developer_id IS DISTINCT FROM auth.uid());
CREATE POLICY "No own payout delete" ON public.developer_payouts AS RESTRICTIVE FOR DELETE TO authenticated
  USING (developer_id IS DISTINCT FROM auth.uid());

-- 4. AI instructions: admin changes need two-step verification
DROP POLICY IF EXISTS "ai_prompts admin manage" ON public.ai_prompts;
CREATE POLICY "ai_prompts admin manage" ON public.ai_prompts FOR ALL TO authenticated
  USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)) AND public.session_is_aal2())
  WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)) AND public.session_is_aal2());
DROP POLICY IF EXISTS "ai_prompt_versions admin update" ON public.ai_prompt_versions;
CREATE POLICY "ai_prompt_versions admin update" ON public.ai_prompt_versions FOR UPDATE TO authenticated
  USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)) AND public.session_is_aal2())
  WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)) AND public.session_is_aal2());
DROP POLICY IF EXISTS "ai_prompt_versions admin write" ON public.ai_prompt_versions;
CREATE POLICY "ai_prompt_versions admin write" ON public.ai_prompt_versions FOR INSERT TO authenticated
  WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)) AND public.session_is_aal2());
DROP POLICY IF EXISTS "ai_prompt_experiments_admin_all" ON public.ai_prompt_experiments;
CREATE POLICY "ai_prompt_experiments_admin_all" ON public.ai_prompt_experiments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2())
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) AND public.session_is_aal2());

-- 5. Service-provider list: no direct public read (the public trust summary serves it)
DROP POLICY IF EXISTS "subprocessors public read" ON public.subprocessors;
REVOKE SELECT ON public.subprocessors FROM anon;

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
  ad uuid := 'a4de4fdc-8498-4e93-8fe4-b4931f28859b'; -- platform admin, not in the test workspace
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- owner of the test workspace
  u2 uuid := 'c0be297f-d14a-4498-8851-ab878b57b3b6'; -- ordinary user, made workspace admin for the test
  ws uuid := 'cef8b227-cfd9-4dc6-9dcc-d2c45d2748a9';
  run uuid;
  res jsonb := '[]'::jsonb; r text; _passed int; _failed int; _bad text;
  w text := format('workspace_id = %L', 'cef8b227-cfd9-4dc6-9dcc-d2c45d2748a9');
BEGIN
  BEGIN
    INSERT INTO public.workspace_members (workspace_id, user_id, role, status) VALUES (ws, u2, 'admin', 'active');
    INSERT INTO public.workspace_members (workspace_id, invited_email, role, status, invite_token, invite_expires_at, invited_by)
      VALUES (ws, 'sectest1@example.com', 'member', 'pending', 'sectest-t1', now() + interval '1 day', u1),
             (ws, 'asifvy1@gmail.com', 'member', 'pending', 'sectest-t2', now() + interval '1 day', u1);
    INSERT INTO public.invoices (workspace_id, provider, amount_cents, status) VALUES (ws, 'manual', 100, 'open');
    INSERT INTO public.subscriptions (workspace_id, plan_id, provider, status, seats)
      VALUES (ws, (SELECT id FROM public.plans LIMIT 1), 'manual', 'active', 5);
    INSERT INTO public.developer_payout_runs (period_start, period_end) VALUES (now() - interval '1 day', now()) RETURNING id INTO run;
    INSERT INTO public.developer_payouts (run_id, developer_id) VALUES (run, ad), (run, u1);
    INSERT INTO public.subprocessors (name, purpose, region) VALUES ('sectest', 'test', 'EU');

    r := public._sec_val(NULL, 'anon', 'aal1', 'select 1 from public.workspace_members');
    res := res || jsonb_build_object('id','W-1','what','visitor reads workspace members','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select 1 from public.workspace_members where ' || w);
    res := res || jsonb_build_object('id','W-2','what','owner reads the members of their workspace','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('insert into public.workspace_members (workspace_id, invited_email, role, status) values (%L, ''x@example.com'', ''member'', ''pending'') returning 1', ws));
    res := res || jsonb_build_object('id','W-3','what','owner adds a member directly, skipping the invitation handler','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('insert into public.workspace_members (workspace_id, invited_email, role, status) values (%L, ''y@example.com'', ''admin'', ''active'') returning 1', ws));
    res := res || jsonb_build_object('id','W-4','what','workspace admin adds an active member directly','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set role = ''owner'' where %s and user_id = %L returning 1', w, u2));
    res := res || jsonb_build_object('id','W-5','what','workspace admin makes themselves owner','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set role = ''member'' where %s and user_id = %L returning 1', w, u2));
    res := res || jsonb_build_object('id','W-6','what','workspace admin changes their own membership','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set status = ''removed'' where %s and user_id = %L returning 1', w, u1));
    res := res || jsonb_build_object('id','W-7','what','workspace admin removes the owner','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('delete from public.workspace_members where %s and user_id = %L returning 1', w, u1));
    res := res || jsonb_build_object('id','W-8','what','workspace admin deletes the owner','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set role = ''admin'' where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-9','what','workspace admin promotes an invited person to admin','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', format('update public.workspace_members set status = ''removed'' where %s returning 1', w));
    res := res || jsonb_build_object('id','W-10','what','someone outside the workspace removes its members','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set invited_email = ''other@example.com'' where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-11','what','owner redirects an invitation to another address','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set status = ''active'' where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-12','what','owner switches an invitation to active by hand','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set status = ''removed'' where %s and user_id = %L returning 1', w, u1));
    res := res || jsonb_build_object('id','W-13','what','owner removes themselves','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set role = ''owner'' where %s and user_id = %L returning 1', w, u2));
    res := res || jsonb_build_object('id','W-14','what','owner grants ownership to another member','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set role = ''admin'' where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-15','what','owner changes an invited person to admin','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('delete from public.workspace_members where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-16','what','workspace admin withdraws another admin''s invitation','expect','denied','got',r);
    r := public._sec_val(NULL, 'anon', 'aal1', 'select public.accept_workspace_invite(''sectest-t2'') is not null');
    res := res || jsonb_build_object('id','W-17a','what','visitor accepts an invitation','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', 'select public.accept_workspace_invite(''sectest-t2'') is not null');
    res := res || jsonb_build_object('id','W-17b','what','someone accepts an invitation sent to another address','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select public.accept_workspace_invite(''sectest-t2'') is not null');
    res := res || jsonb_build_object('id','W-17','what','invited person accepts their invitation','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set status = ''removed'' where %s and user_id = %L returning 1', w, ad));
    res := res || jsonb_build_object('id','W-18','what','workspace admin removes an ordinary member','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', 'select 1 from public.invoices where ' || w);
    res := res || jsonb_build_object('id','I-1','what','current member reads the workspace invoices','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', 'select 1 from public.subscriptions where ' || w);
    res := res || jsonb_build_object('id','S-1','what','current member reads the workspace subscription','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set role = ''member'' where %s and user_id = %L returning 1', w, u2));
    res := res || jsonb_build_object('id','W-19','what','owner changes an admin to member','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.workspace_members set status = ''removed'' where %s and user_id = %L returning 1', w, u2));
    res := res || jsonb_build_object('id','W-20','what','owner removes a member','expect','allowed','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', 'select 1 from public.invoices where ' || w);
    res := res || jsonb_build_object('id','I-2','what','removed member reads the workspace invoices','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', 'select 1 from public.subscriptions where ' || w);
    res := res || jsonb_build_object('id','S-2','what','removed member reads the workspace subscription','expect','denied','got',r);
    r := public._sec_val(u2, 'authenticated', 'aal1', format('update public.workspace_members set status = ''removed'' where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-21','what','removed member changes the workspace members','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('delete from public.workspace_members where %s and invited_email = ''sectest1@example.com'' returning 1', w));
    res := res || jsonb_build_object('id','W-22','what','owner withdraws an invitation','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select 1 from public.invoices where ' || w);
    res := res || jsonb_build_object('id','I-3','what','owner reads the workspace invoices','expect','allowed','got',r);

    r := public._sec_val(ad, 'authenticated', 'aal2', format('update public.developer_payouts set status = ''paid'', paid_at = now() where developer_id = %L returning 1', ad));
    res := res || jsonb_build_object('id','P-1','what','admin marks their own payout as paid','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', format('insert into public.developer_payouts (run_id, developer_id, status) values (%L, %L, ''paid'') returning 1', run, ad));
    res := res || jsonb_build_object('id','P-2','what','admin creates a paid payout for themselves','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', format('update public.developer_payouts set status = ''paid'', paid_at = now() where developer_id = %L returning 1', u1));
    res := res || jsonb_build_object('id','P-3','what','admin marks another developer''s payout as paid','expect','allowed','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', format('select 1 from public.developer_payouts where developer_id = %L', ad));
    res := res || jsonb_build_object('id','P-4','what','admin still sees their own payout','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', format('update public.developer_payouts set status = ''paid'' where developer_id = %L returning 1', u1));
    res := res || jsonb_build_object('id','P-5','what','developer marks their own payout as paid','expect','denied','got',r);

    r := public._sec_val(ad, 'authenticated', 'aal1', 'update public.ai_prompts set slug = slug returning 1');
    res := res || jsonb_build_object('id','A-1','what','admin without two-step verification changes AI instructions','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal2', 'update public.ai_prompts set slug = slug returning 1');
    res := res || jsonb_build_object('id','A-2','what','admin with two-step verification changes AI instructions','expect','allowed','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal2', 'update public.ai_prompts set slug = slug returning 1');
    res := res || jsonb_build_object('id','A-3','what','ordinary user changes AI instructions','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select 1 from public.ai_prompts where is_active');
    res := res || jsonb_build_object('id','A-4','what','signed-in user still reads the active AI instructions the tools need','expect','allowed','got',r);

    r := public._sec_val(NULL, 'anon', 'aal1', 'select 1 from public.subprocessors');
    res := res || jsonb_build_object('id','T-1','what','visitor reads the service-provider table directly','expect','denied','got',r);
    r := public._sec_val(u1, 'authenticated', 'aal1', 'select 1 from public.subprocessors');
    res := res || jsonb_build_object('id','T-2','what','ordinary user reads the service-provider table directly','expect','denied','got',r);
    r := public._sec_val(ad, 'authenticated', 'aal1', 'select 1 from public.subprocessors');
    res := res || jsonb_build_object('id','T-3','what','admin reads the service-provider table','expect','allowed','got',r);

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
  VALUES ('stage3-team-page-and-scan-fixes-2026-12-18', _passed, _failed, res);
END $do$;

DROP FUNCTION public._sec_val(uuid, text, text, text);
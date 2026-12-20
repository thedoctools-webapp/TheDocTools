-- 1. Upload sessions: owners read only; the server (service role) writes.
DROP POLICY IF EXISTS upload_sessions_owner ON public.file_upload_sessions;
CREATE POLICY upload_sessions_owner_read ON public.file_upload_sessions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 2. Support agents: only an administrator switches an agent on or off.
CREATE OR REPLACE FUNCTION public.guard_cs_agent_self_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR public.cs_is_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;
  IF NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.team_id IS DISTINCT FROM OLD.team_id THEN
    RAISE EXCEPTION 'only an administrator can change an agent''s status, account or team'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_cs_agent_self_change() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_cs_agent_self_change ON public.cs_agents;
CREATE TRIGGER trg_guard_cs_agent_self_change BEFORE UPDATE ON public.cs_agents
  FOR EACH ROW EXECUTE FUNCTION public.guard_cs_agent_self_change();

-- 3. Directory (SCIM) tokens: direct writes need a platform admin with two-step.
DROP POLICY IF EXISTS "Org admins insert scim tokens" ON public.scim_tokens;
DROP POLICY IF EXISTS "Org admins update scim tokens" ON public.scim_tokens;
DROP POLICY IF EXISTS "Org admins delete scim tokens" ON public.scim_tokens;
DROP POLICY IF EXISTS "Admins manage scim tokens" ON public.scim_tokens;
CREATE POLICY "Admins manage scim tokens" ON public.scim_tokens
  FOR ALL TO authenticated
  USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) AND public.session_is_aal2())
  WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) AND public.session_is_aal2());

-- 4. AI models: changes need two-step.
DROP POLICY IF EXISTS "ai_models admin manage" ON public.ai_models;
CREATE POLICY "ai_models admin manage" ON public.ai_models
  FOR ALL TO authenticated
  USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) AND public.session_is_aal2())
  WITH CHECK ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) AND public.session_is_aal2());

-- 5. Daily activity summary: reading needs two-step.
DROP POLICY IF EXISTS "admins read daily" ON public.analytics_daily;
CREATE POLICY "admins read daily" ON public.analytics_daily
  FOR SELECT TO authenticated
  USING ((public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin')) AND public.session_is_aal2());

-- Self-tests with simulated sign-ins; everything inside is rolled back.
DO $$
DECLARE
  u uuid; a uuid; res text := ''; n int; mid uuid; sid uuid;
BEGIN
  SELECT id INTO u FROM auth.users x WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = x.id) LIMIT 1;
  IF u IS NULL THEN
    SELECT id INTO u FROM auth.users x WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = x.id AND r.role IN ('admin','super_admin','support','moderator')) LIMIT 1;
  END IF;
  SELECT r.user_id INTO a FROM public.user_roles r WHERE r.role = 'admin' LIMIT 1;
  BEGIN
    INSERT INTO public.cs_agents (user_id, is_active, display_name) VALUES (u, false, 'selftest');
    INSERT INTO public.ai_models (slug, provider, model_id, label) VALUES ('selftest-model','selftest','selftest','selftest') RETURNING id INTO mid;
    INSERT INTO public.file_upload_sessions (user_id, target_bucket, target_path, original_name, total_bytes)
      VALUES (u, 'user-files', u::text || '/x/a.pdf', 'a.pdf', 10) RETURNING id INTO sid;

    -- ordinary user
    PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    PERFORM set_config('role', 'authenticated', true);
    BEGIN
      UPDATE public.cs_agents SET is_active = true WHERE user_id = u;
      res := res || 'FAIL agent reactivated; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok agent cannot reactivate; '; END;
    UPDATE public.cs_agents SET display_name = 'selftest2' WHERE user_id = u; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' agent edits own name; ';
    UPDATE public.file_upload_sessions SET target_path = 'other/x/b.pdf', total_bytes = 0 WHERE id = sid; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 0 THEN 'ok' ELSE 'FAIL' END || ' session not editable; ';
    BEGIN
      INSERT INTO public.file_upload_sessions (user_id, target_bucket, target_path, original_name, total_bytes) VALUES (u, 'user-files', 'other/x/b.pdf', 'b.pdf', 0);
      res := res || 'FAIL session inserted; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok session not creatable; '; END;
    SELECT count(*) INTO n FROM public.file_upload_sessions WHERE id = sid;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' session readable by owner; ';
    UPDATE public.ai_models SET label = 'x' WHERE id = mid; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 0 THEN 'ok' ELSE 'FAIL' END || ' user cannot edit model; ';

    -- admin without two-step
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    UPDATE public.ai_models SET label = 'x' WHERE id = mid; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 0 THEN 'ok' ELSE 'FAIL' END || ' admin aal1 cannot edit model; ';
    -- admin with two-step
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    UPDATE public.ai_models SET label = 'x' WHERE id = mid; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' admin aal2 edits model; ';
    UPDATE public.cs_agents SET is_active = true WHERE user_id = u; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' admin activates agent; ';

    RAISE EXCEPTION USING MESSAGE = 'SELFTEST ' || res, ERRCODE = 'P0999';
  EXCEPTION WHEN SQLSTATE 'P0999' THEN
    res := SQLERRM;
  END;
  IF res LIKE '%FAIL%' OR res NOT LIKE 'SELFTEST %' THEN
    RAISE EXCEPTION 'self-tests failed: %', res;
  END IF;
  RAISE NOTICE '%', res;
END $$;
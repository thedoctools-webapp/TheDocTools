-- Direct Data API calls run as authenticated/anon; server code and definer
-- functions run as another role and pass through these guards.
CREATE OR REPLACE FUNCTION public.guard_profile_trust_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
     OR NEW.plan_id IS DISTINCT FROM OLD.plan_id
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'suspension and plan are set by an administrator' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_profile_trust_fields ON public.profiles;
CREATE TRIGGER trg_guard_profile_trust_fields BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_trust_fields();

CREATE OR REPLACE FUNCTION public.guard_affiliate_trust_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.crm_is_manager() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.approved_at := NULL;
    NEW.commission_rate := 20;
    NEW.total_clicks := 0;
    NEW.total_signups := 0;
    NEW.total_commission_usd := 0;
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
     OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
     OR NEW.total_clicks IS DISTINCT FROM OLD.total_clicks
     OR NEW.total_signups IS DISTINCT FROM OLD.total_signups
     OR NEW.total_commission_usd IS DISTINCT FROM OLD.total_commission_usd
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'approval, commission and totals are set by a manager' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_affiliate_trust_fields ON public.mkt_affiliates;
CREATE TRIGGER trg_guard_affiliate_trust_fields BEFORE INSERT OR UPDATE ON public.mkt_affiliates
  FOR EACH ROW EXECUTE FUNCTION public.guard_affiliate_trust_fields();

CREATE OR REPLACE FUNCTION public.guard_oauth_revoke_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'revoked_at' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'revoked_at' - 'updated_at')
     OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN
    RAISE EXCEPTION 'app access can only be withdrawn here' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_oauth_grant_revoke_only ON public.oauth_grants;
CREATE TRIGGER trg_guard_oauth_grant_revoke_only BEFORE UPDATE ON public.oauth_grants
  FOR EACH ROW EXECUTE FUNCTION public.guard_oauth_revoke_only();
DROP TRIGGER IF EXISTS trg_guard_oauth_token_revoke_only ON public.oauth_access_tokens;
CREATE TRIGGER trg_guard_oauth_token_revoke_only BEFORE UPDATE ON public.oauth_access_tokens
  FOR EACH ROW EXECUTE FUNCTION public.guard_oauth_revoke_only();

DO $$
DECLARE u uuid; res text := ''; n int; appid uuid; gid uuid; s text; r numeric;
BEGIN
  SELECT id INTO u FROM auth.users x WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = x.id AND r.role IN ('admin','super_admin','manager','marketing_manager')) LIMIT 1;
  BEGIN
    INSERT INTO public.oauth_apps (owner_id, name, client_id, client_secret_hash, client_secret_prefix, redirect_uris, scopes, status)
      VALUES (u, 'selftest', 'selftest-client', 'x', 'x', ARRAY['https://example.com/cb'], ARRAY['read'], 'active') RETURNING id INTO appid;
    INSERT INTO public.oauth_grants (app_id, user_id, scopes) VALUES (appid, u, ARRAY['read']) RETURNING id INTO gid;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    PERFORM set_config('role', 'authenticated', true);

    BEGIN UPDATE public.profiles SET suspended_at = now() WHERE id = u; res := res || 'FAIL self suspend change; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok suspension locked; '; END;
    UPDATE public.profiles SET full_name = 'selftest' WHERE id = u; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' own name editable; ';

    INSERT INTO public.mkt_affiliates (user_id, code, status, commission_rate, approved_at) VALUES (u, 'selftest-code', 'approved', 90, now());
    SELECT status, commission_rate INTO s, r FROM public.mkt_affiliates WHERE user_id = u AND code = 'selftest-code';
    res := res || CASE WHEN s = 'pending' AND r = 20 THEN 'ok' ELSE 'FAIL' END || ' affiliate starts pending; ';
    BEGIN UPDATE public.mkt_affiliates SET status = 'approved' WHERE code = 'selftest-code'; res := res || 'FAIL self approve; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok self approve refused; '; END;
    UPDATE public.mkt_affiliates SET website = 'https://example.com' WHERE code = 'selftest-code'; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' affiliate details editable; ';

    BEGIN UPDATE public.oauth_grants SET scopes = ARRAY['read','write'] WHERE id = gid; res := res || 'FAIL scope widened; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok scopes locked; '; END;
    UPDATE public.oauth_grants SET revoked_at = now() WHERE id = gid; GET DIAGNOSTICS n = ROW_COUNT;
    res := res || CASE WHEN n = 1 THEN 'ok' ELSE 'FAIL' END || ' disconnect works; ';
    BEGIN UPDATE public.oauth_grants SET revoked_at = NULL WHERE id = gid; res := res || 'FAIL reconnected; ';
    EXCEPTION WHEN insufficient_privilege THEN res := res || 'ok cannot undo disconnect; '; END;

    RAISE EXCEPTION USING MESSAGE = 'SELFTEST ' || res, ERRCODE = 'P0999';
  EXCEPTION WHEN SQLSTATE 'P0999' THEN res := SQLERRM;
  END;
  IF res LIKE '%FAIL%' OR res NOT LIKE 'SELFTEST %' THEN RAISE EXCEPTION 'self-tests failed: %', res; END IF;
END $$;

-- Wave 5 | Events & Jobs for the Authorization Platform

-- =========================
-- Trigger: role bindings -> outbox
-- =========================
CREATE OR REPLACE FUNCTION public.authz_emit_role_binding_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic TEXT;
  v_payload JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_topic := 'authz.role_binding.created';
    v_payload := jsonb_build_object(
      'binding_id', NEW.id,
      'user_id', NEW.user_id,
      'role_id', NEW.role_id,
      'scope_type', NEW.scope_type,
      'scope_id', NEW.scope_id,
      'tenant_id', NEW.tenant_id,
      'granted_by', NEW.granted_by,
      'valid_from', NEW.valid_from,
      'valid_until', NEW.valid_until,
      'justification', NEW.justification
    );
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL THEN
      v_topic := 'authz.role_binding.revoked';
      v_payload := jsonb_build_object(
        'binding_id', NEW.id,
        'user_id', NEW.user_id,
        'role_id', NEW.role_id,
        'revoked_by', NEW.revoked_by,
        'revoked_at', NEW.revoked_at,
        'reason', NEW.revocation_reason
      );
    ELSE
      v_topic := 'authz.role_binding.updated';
      v_payload := jsonb_build_object(
        'binding_id', NEW.id,
        'user_id', NEW.user_id,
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
$$;

DROP TRIGGER IF EXISTS trg_authz_role_binding_events ON public.authz_role_bindings;
CREATE TRIGGER trg_authz_role_binding_events
AFTER INSERT OR UPDATE ON public.authz_role_bindings
FOR EACH ROW EXECUTE FUNCTION public.authz_emit_role_binding_event();

-- =========================
-- Trigger: break-glass -> outbox
-- =========================
CREATE OR REPLACE FUNCTION public.authz_emit_break_glass_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic TEXT;
  v_payload JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_topic := 'authz.break_glass.granted';
    v_payload := to_jsonb(NEW) - 'created_at' - 'updated_at';
  ELSIF TG_OP = 'UPDATE' AND (OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL) THEN
    v_topic := 'authz.break_glass.revoked';
    v_payload := jsonb_build_object(
      'grant_id', NEW.id,
      'user_id', NEW.user_id,
      'revoked_at', NEW.revoked_at,
      'revoked_by', NEW.revoked_by
    );
  END IF;

  IF v_topic IS NOT NULL THEN
    PERFORM public.enqueue_outbox(v_topic, v_payload, 'authz_break_glass', NEW.id::text);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_authz_break_glass_events ON public.authz_break_glass;
CREATE TRIGGER trg_authz_break_glass_events
AFTER INSERT OR UPDATE ON public.authz_break_glass
FOR EACH ROW EXECUTE FUNCTION public.authz_emit_break_glass_event();

-- =========================
-- Trigger: policies -> outbox
-- =========================
CREATE OR REPLACE FUNCTION public.authz_emit_policy_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_topic := 'authz.policy.published';
  ELSE
    v_topic := 'authz.policy.updated';
  END IF;
  PERFORM public.enqueue_outbox(
    v_topic,
    jsonb_build_object(
      'policy_id', NEW.id,
      'name', NEW.name,
      'effect', NEW.effect,
      'enabled', NEW.enabled,
      'priority', NEW.priority
    ),
    'authz_policy',
    NEW.id::text
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_authz_policy_events ON public.authz_policies;
CREATE TRIGGER trg_authz_policy_events
AFTER INSERT OR UPDATE ON public.authz_policies
FOR EACH ROW EXECUTE FUNCTION public.authz_emit_policy_event();

-- =========================
-- Maintenance: prune decision cache
-- =========================
CREATE OR REPLACE FUNCTION public.authz_prune_decision_cache()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count INTEGER;
BEGIN
  DELETE FROM public.authz_decision_cache
   WHERE expires_at IS NOT NULL AND expires_at < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.authz_prune_decision_cache() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authz_prune_decision_cache() TO service_role;

-- =========================
-- Maintenance: prune decision log
-- =========================
CREATE OR REPLACE FUNCTION public.authz_prune_decision_log(_retain_days INTEGER DEFAULT 90)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count INTEGER;
BEGIN
  DELETE FROM public.authz_decision_log
   WHERE created_at < now() - make_interval(days => GREATEST(_retain_days, 1));
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.authz_prune_decision_log(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authz_prune_decision_log(INTEGER) TO service_role;

-- =========================
-- Maintenance: expire role bindings (auto-revoke past valid_until)
-- =========================
CREATE OR REPLACE FUNCTION public.authz_expire_role_bindings()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count INTEGER;
BEGIN
  UPDATE public.authz_role_bindings
     SET revoked_at = now(),
         revocation_reason = COALESCE(revocation_reason, 'auto-expired')
   WHERE revoked_at IS NULL
     AND valid_until IS NOT NULL
     AND valid_until < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.authz_expire_role_bindings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authz_expire_role_bindings() TO service_role;

-- =========================
-- Maintenance: expire break-glass grants
-- =========================
CREATE OR REPLACE FUNCTION public.authz_expire_break_glass()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_count INTEGER;
BEGIN
  UPDATE public.authz_break_glass
     SET revoked_at = now()
   WHERE revoked_at IS NULL
     AND expires_at IS NOT NULL
     AND expires_at < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.authz_expire_break_glass() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.authz_expire_break_glass() TO service_role;

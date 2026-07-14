
-- Wave 6 | Observability RPCs

-- Seed metrics permission
INSERT INTO public.authz_permissions (key, resource, action, description, category, is_dangerous)
VALUES ('authz.view.metrics', 'authz', 'view.metrics', 'View authorization platform metrics and dashboards', 'authz', false)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.authz_role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.authz_roles r
  JOIN public.authz_permissions p ON p.key = 'authz.view.metrics'
 WHERE r.key IN ('super_admin','org_admin')
ON CONFLICT DO NOTHING;

-- Guard: service_role OR user with authz.view.metrics
CREATE OR REPLACE FUNCTION public.authz_metrics_can_view()
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN RETURN TRUE; END IF;
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  RETURN public.authz_has_permission(auth.uid(), 'authz.view.metrics', '{}'::jsonb, '{}'::jsonb);
END; $$;
REVOKE ALL ON FUNCTION public.authz_metrics_can_view() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_metrics_can_view() TO authenticated, service_role;

-- Summary
CREATE OR REPLACE FUNCTION public.authz_metrics_summary()
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_24h JSONB; v_7d JSONB; v_now TIMESTAMPTZ := now();
BEGIN
  IF NOT public.authz_metrics_can_view() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  SELECT jsonb_build_object(
    'total', COUNT(*),
    'permit', COUNT(*) FILTER (WHERE decision='allow'),
    'deny', COUNT(*) FILTER (WHERE decision='deny'),
    'avg_latency_ms', COALESCE(AVG(latency_ms)::int, 0)
  ) INTO v_24h FROM public.authz_decision_log WHERE created_at >= v_now - interval '24 hours';

  SELECT jsonb_build_object(
    'total', COUNT(*),
    'permit', COUNT(*) FILTER (WHERE decision='allow'),
    'deny', COUNT(*) FILTER (WHERE decision='deny'),
    'avg_latency_ms', COALESCE(AVG(latency_ms)::int, 0)
  ) INTO v_7d FROM public.authz_decision_log WHERE created_at >= v_now - interval '7 days';

  RETURN jsonb_build_object(
    'window_24h', v_24h,
    'window_7d', v_7d,
    'cache_entries', (SELECT COUNT(*) FROM public.authz_decision_cache WHERE expires_at > v_now),
    'active_bindings', (SELECT COUNT(*) FROM public.authz_role_bindings WHERE revoked_at IS NULL AND (valid_until IS NULL OR valid_until > v_now)),
    'active_break_glass', (SELECT COUNT(*) FROM public.authz_break_glass WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > v_now)),
    'policies_enabled', (SELECT COUNT(*) FROM public.authz_policies WHERE enabled=true)
  );
END; $$;
REVOKE ALL ON FUNCTION public.authz_metrics_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_metrics_summary() TO authenticated, service_role;

-- Top denies
CREATE OR REPLACE FUNCTION public.authz_metrics_top_denies(_limit INTEGER DEFAULT 10)
RETURNS TABLE(permission TEXT, deny_count BIGINT, last_seen TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.authz_metrics_can_view() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  SELECT action, COUNT(*)::bigint, MAX(created_at)
    FROM public.authz_decision_log
   WHERE decision='deny' AND created_at >= now() - interval '7 days'
   GROUP BY action ORDER BY 2 DESC LIMIT GREATEST(_limit,1);
END; $$;
REVOKE ALL ON FUNCTION public.authz_metrics_top_denies(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_metrics_top_denies(INTEGER) TO authenticated, service_role;

-- Top actors
CREATE OR REPLACE FUNCTION public.authz_metrics_top_actors(_limit INTEGER DEFAULT 10)
RETURNS TABLE(actor_id UUID, decisions BIGINT, denies BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.authz_metrics_can_view() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  SELECT l.actor_id, COUNT(*)::bigint,
         COUNT(*) FILTER (WHERE decision='deny')::bigint
    FROM public.authz_decision_log l
   WHERE l.actor_id IS NOT NULL AND l.created_at >= now() - interval '7 days'
   GROUP BY l.actor_id ORDER BY 2 DESC LIMIT GREATEST(_limit,1);
END; $$;
REVOKE ALL ON FUNCTION public.authz_metrics_top_actors(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_metrics_top_actors(INTEGER) TO authenticated, service_role;

-- Daily timeseries
CREATE OR REPLACE FUNCTION public.authz_metrics_daily_timeseries(_days INTEGER DEFAULT 14)
RETURNS TABLE(day DATE, permits BIGINT, denies BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.authz_metrics_can_view() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  WITH series AS (
    SELECT generate_series(
      (CURRENT_DATE - (GREATEST(_days,1)-1) * interval '1 day')::date,
      CURRENT_DATE, interval '1 day')::date AS d)
  SELECT s.d,
         COALESCE(SUM(CASE WHEN l.decision='allow' THEN 1 ELSE 0 END),0)::bigint,
         COALESCE(SUM(CASE WHEN l.decision='deny' THEN 1 ELSE 0 END),0)::bigint
    FROM series s LEFT JOIN public.authz_decision_log l ON l.created_at::date = s.d
   GROUP BY s.d ORDER BY s.d;
END; $$;
REVOKE ALL ON FUNCTION public.authz_metrics_daily_timeseries(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_metrics_daily_timeseries(INTEGER) TO authenticated, service_role;

-- Active break-glass sessions
CREATE OR REPLACE FUNCTION public.authz_active_break_glass()
RETURNS TABLE(id UUID, user_id UUID, granted_by UUID, reason TEXT,
              scope_type TEXT, scope_id UUID, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.authz_metrics_can_view() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  RETURN QUERY
  SELECT bg.id, bg.user_id, bg.granted_by, bg.reason,
         bg.scope_type, bg.scope_id, bg.expires_at, bg.created_at
    FROM public.authz_break_glass bg
   WHERE bg.revoked_at IS NULL AND (bg.expires_at IS NULL OR bg.expires_at > now())
   ORDER BY bg.created_at DESC;
END; $$;
REVOKE ALL ON FUNCTION public.authz_active_break_glass() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.authz_active_break_glass() TO authenticated, service_role;

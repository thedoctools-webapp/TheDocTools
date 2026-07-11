
CREATE INDEX IF NOT EXISTS idx_tool_usage_tool_name_created_at
  ON public.tool_usage (tool_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tool_usage_created_at
  ON public.tool_usage (created_at DESC);

CREATE OR REPLACE FUNCTION public.purge_old_page_views(_older_than_days integer DEFAULT 90)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE removed integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.page_views WHERE created_at < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END; $$;

CREATE OR REPLACE FUNCTION public.purge_old_events(_older_than_days integer DEFAULT 90)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE removed integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.events WHERE created_at < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END; $$;

CREATE OR REPLACE FUNCTION public.purge_old_service_logs(_older_than_days integer DEFAULT 30)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE removed integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.service_logs WHERE created_at < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END; $$;

CREATE OR REPLACE FUNCTION public.purge_old_api_request_logs(_older_than_days integer DEFAULT 30)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE removed integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.api_request_logs WHERE created_at < now() - make_interval(days => _older_than_days);
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END; $$;

CREATE OR REPLACE FUNCTION public.purge_old_error_reports(_older_than_days integer DEFAULT 60)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE removed integer;
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  DELETE FROM public.error_reports
    WHERE last_seen_at < now() - make_interval(days => _older_than_days)
      AND resolved = true;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END; $$;

REVOKE ALL ON FUNCTION public.purge_old_page_views(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_old_events(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_old_service_logs(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_old_api_request_logs(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_old_error_reports(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_old_page_views(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_old_events(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_old_service_logs(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_old_api_request_logs(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_old_error_reports(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.recent_critical_errors(_limit integer DEFAULT 50)
RETURNS TABLE(id uuid, first_seen_at timestamptz, last_seen_at timestamptz, count integer, service text, message text, fingerprint text, resolved boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id, first_seen_at, last_seen_at, count, service, message, fingerprint, resolved
  FROM public.error_reports
  WHERE (public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role))
    AND resolved = false
    AND last_seen_at > now() - interval '7 days'
  ORDER BY count DESC, last_seen_at DESC
  LIMIT LEAST(_limit, 200)
$$;
REVOKE ALL ON FUNCTION public.recent_critical_errors(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recent_critical_errors(integer) TO authenticated, service_role;

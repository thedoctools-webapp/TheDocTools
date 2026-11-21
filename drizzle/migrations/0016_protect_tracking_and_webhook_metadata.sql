REVOKE ALL PRIVILEGES ON TABLE public.track_event_defs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.track_goals FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.track_metric_defs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.wh_event_defs FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.track_event_defs TO authenticated;
GRANT ALL ON TABLE public.track_event_defs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.track_goals TO authenticated;
GRANT ALL ON TABLE public.track_goals TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.track_metric_defs TO authenticated;
GRANT ALL ON TABLE public.track_metric_defs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wh_event_defs TO authenticated;
GRANT ALL ON TABLE public.wh_event_defs TO service_role;

DROP POLICY IF EXISTS "event defs readable" ON public.track_event_defs;
DROP POLICY IF EXISTS "admins manage event defs" ON public.track_event_defs;
CREATE POLICY "Tracking administrators manage event definitions" ON public.track_event_defs
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "goals readable" ON public.track_goals;
DROP POLICY IF EXISTS "admins manage goals" ON public.track_goals;
CREATE POLICY "Tracking administrators manage goals" ON public.track_goals
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "metric defs readable" ON public.track_metric_defs;
DROP POLICY IF EXISTS "admins manage metric defs" ON public.track_metric_defs;
CREATE POLICY "Tracking administrators manage metric definitions" ON public.track_metric_defs
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "Signed-in users read webhook event definitions" ON public.wh_event_defs;
DROP POLICY IF EXISTS "Administrators add webhook event definitions" ON public.wh_event_defs;
DROP POLICY IF EXISTS "Administrators update webhook event definitions" ON public.wh_event_defs;
DROP POLICY IF EXISTS "Administrators delete webhook event definitions" ON public.wh_event_defs;
CREATE POLICY "Webhook administrators manage event definitions" ON public.wh_event_defs
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE OR REPLACE FUNCTION public.get_public_webhook_event_catalogue()
RETURNS TABLE (event_type text, category text, version integer, description text, status text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT e.event_type, e.category, e.version, e.description, e.status
  FROM public.wh_event_defs AS e
  WHERE e.status <> 'archived'
  ORDER BY e.category, e.event_type;
$$;
REVOKE ALL ON FUNCTION public.get_public_webhook_event_catalogue() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_webhook_event_catalogue() TO authenticated, service_role;
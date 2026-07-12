-- =========================================================
-- Foundation Security Hardening (Sprint 0 audit fix)
-- =========================================================

-- 1) Audit-log tables: enforce actor_id = auth.uid() on inserts
DROP POLICY IF EXISTS "cms_pages_audit_log insert" ON public.cms_pages_audit_log;
CREATE POLICY "cms_pages_audit_log insert"
  ON public.cms_pages_audit_log
  FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

DROP POLICY IF EXISTS "media_assets_audit_log insert" ON public.media_assets_audit_log;
CREATE POLICY "media_assets_audit_log insert"
  ON public.media_assets_audit_log
  FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

DROP POLICY IF EXISTS "tools_audit_log system insert" ON public.tools_audit_log;
CREATE POLICY "tools_audit_log insert"
  ON public.tools_audit_log
  FOR INSERT
  TO authenticated
  WITH CHECK (
    actor_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

-- 2) Search telemetry: authenticated-only inserts (was open to anon)
DROP POLICY IF EXISTS "search_click_log insert" ON public.search_click_log;
CREATE POLICY "search_click_log insert"
  ON public.search_click_log
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "search_query_log insert" ON public.search_query_log;
CREATE POLICY "search_query_log insert"
  ON public.search_query_log
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- 3) request_rate_limits: explicit deny for client roles; service-only via SECURITY DEFINER
REVOKE ALL ON public.request_rate_limits FROM anon, authenticated;
GRANT ALL ON public.request_rate_limits TO service_role;

DROP POLICY IF EXISTS "request_rate_limits service only" ON public.request_rate_limits;
CREATE POLICY "request_rate_limits service only"
  ON public.request_rate_limits
  AS RESTRICTIVE
  FOR ALL
  TO authenticated, anon
  USING (false)
  WITH CHECK (false);

COMMENT ON TABLE public.request_rate_limits IS
  'Internal rate-limit counters. Accessed only via public.check_rate_limit() (SECURITY DEFINER). No direct client access.';

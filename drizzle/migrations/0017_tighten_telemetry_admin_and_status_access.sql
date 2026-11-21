REVOKE ALL PRIVILEGES ON TABLE public.analytics_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.analytics_events FROM authenticated;
GRANT SELECT ON TABLE public.analytics_events TO authenticated;
GRANT ALL ON TABLE public.analytics_events TO service_role;
DROP POLICY IF EXISTS "insert own events" ON public.analytics_events;
DROP POLICY IF EXISTS "admins read events" ON public.analytics_events;
CREATE POLICY "Analytics administrators read events" ON public.analytics_events
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));

REVOKE ALL PRIVILEGES ON TABLE public.web_vitals_events FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.web_vitals_events FROM authenticated;
GRANT SELECT ON TABLE public.web_vitals_events TO authenticated;
GRANT ALL ON TABLE public.web_vitals_events TO service_role;
DROP POLICY IF EXISTS "Anyone can insert web vitals" ON public.web_vitals_events;
DROP POLICY IF EXISTS "Admins can view web vitals events" ON public.web_vitals_events;
CREATE POLICY "Analytics administrators read web vitals" ON public.web_vitals_events
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "Anyone can record own assignment" ON public.experiment_assignments;
CREATE POLICY "Users record valid experiment assignments" ON public.experiment_assignments
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    session_id IS NOT NULL
    AND length(btrim(session_id)) BETWEEN 1 AND 128
    AND ((auth.uid() IS NULL AND user_id IS NULL) OR (auth.uid() IS NOT NULL AND user_id = auth.uid()))
    AND EXISTS (
      SELECT 1
      FROM public.experiments AS e
      WHERE e.id = experiment_assignments.experiment_id
        AND e.status = 'running'
        AND e.variants @> jsonb_build_array(jsonb_build_object('key', experiment_assignments.variant))
    )
  );

REVOKE ALL PRIVILEGES ON TABLE public.authz_decision_log FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.authz_decision_log FROM authenticated;
GRANT SELECT ON TABLE public.authz_decision_log TO authenticated;
GRANT ALL ON TABLE public.authz_decision_log TO service_role;
DROP POLICY IF EXISTS "authz_dl append only" ON public.authz_decision_log;

REVOKE ALL PRIVILEGES ON TABLE public.category_analytics_daily FROM anon;
GRANT SELECT ON TABLE public.category_analytics_daily TO authenticated;
GRANT ALL ON TABLE public.category_analytics_daily TO service_role;
DROP POLICY IF EXISTS "Category analytics public read" ON public.category_analytics_daily;
CREATE POLICY "Administrators read category analytics" ON public.category_analytics_daily
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));

REVOKE ALL PRIVILEGES ON TABLE public.category_assignments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.category_assignments TO authenticated;
GRANT ALL ON TABLE public.category_assignments TO service_role;
DROP POLICY IF EXISTS "Category assignments public read" ON public.category_assignments;
REVOKE ALL PRIVILEGES ON TABLE public.category_closure FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.category_closure TO authenticated;
GRANT ALL ON TABLE public.category_closure TO service_role;
DROP POLICY IF EXISTS "Category closure public read" ON public.category_closure;

REVOKE ALL PRIVILEGES ON TABLE public.mon_services FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mon_services TO authenticated;
GRANT ALL ON TABLE public.mon_services TO service_role;
DROP POLICY IF EXISTS mon_services_read_all ON public.mon_services;
DROP POLICY IF EXISTS mon_services_admin_write ON public.mon_services;
CREATE POLICY "Administrators manage monitored services" ON public.mon_services
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

REVOKE ALL PRIVILEGES ON TABLE public.pay_providers FROM anon;
GRANT SELECT ON TABLE public.pay_providers TO authenticated;
GRANT ALL ON TABLE public.pay_providers TO service_role;
DROP POLICY IF EXISTS pay_providers_read ON public.pay_providers;
CREATE POLICY "Administrators read payment providers" ON public.pay_providers
  FOR SELECT TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));

REVOKE ALL PRIVILEGES ON TABLE public.slo_definitions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.slo_definitions TO authenticated;
GRANT ALL ON TABLE public.slo_definitions TO service_role;
DROP POLICY IF EXISTS slo_def_read_all ON public.slo_definitions;
DROP POLICY IF EXISTS slo_def_admin ON public.slo_definitions;
CREATE POLICY "Administrators manage SLO definitions" ON public.slo_definitions
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE OR REPLACE FUNCTION public.get_public_slo_status()
RETURNS TABLE (
  slo_id uuid,
  service text,
  name text,
  objective numeric,
  attainment numeric,
  measured_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.id, s.service, s.name, s.objective, latest.attainment, latest.measured_at
  FROM public.slo_definitions AS s
  LEFT JOIN LATERAL (
    SELECT m.attainment, m.measured_at
    FROM public.slo_measurements AS m
    WHERE m.slo_id = s.id
    ORDER BY m.measured_at DESC
    LIMIT 1
  ) AS latest ON true
  WHERE s.enabled
  ORDER BY s.service, s.name;
$$;
REVOKE ALL ON FUNCTION public.get_public_slo_status() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_slo_status() TO anon, authenticated, service_role;

REVOKE ALL PRIVILEGES ON TABLE public.tenant_regions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tenant_regions TO authenticated;
GRANT ALL ON TABLE public.tenant_regions TO service_role;
DROP POLICY IF EXISTS "tenant_regions public read" ON public.tenant_regions;
DROP POLICY IF EXISTS "tenant_regions admin write" ON public.tenant_regions;
CREATE POLICY "Administrators manage tenant regions" ON public.tenant_regions
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

REVOKE ALL PRIVILEGES ON TABLE public.tool_health_checks FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.tool_health_checks TO authenticated;
GRANT ALL ON TABLE public.tool_health_checks TO service_role;
DROP POLICY IF EXISTS "tool_health_public_read" ON public.tool_health_checks;
DROP POLICY IF EXISTS "tool_health_admin_write" ON public.tool_health_checks;
CREATE POLICY "Administrators manage tool health checks" ON public.tool_health_checks
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE OR REPLACE FUNCTION public.get_category_tree(_taxonomy_code text DEFAULT 'tools'::text)
RETURNS TABLE (
  id uuid, parent_id uuid, slug text, display_name text, short_description text,
  icon text, emoji text, color text, depth integer, path text, sort_order integer,
  status public.category_status, visibility public.category_visibility,
  is_featured boolean, child_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT n.id, n.parent_id, n.slug, n.display_name, n.short_description,
         n.icon, n.emoji, n.color, n.depth, n.path, n.sort_order,
         n.status, n.visibility, n.is_featured,
         (SELECT count(*) FROM public.category_nodes c
           WHERE c.parent_id = n.id AND c.deleted_at IS NULL) AS child_count
  FROM public.category_nodes n
  JOIN public.taxonomies t ON t.id = n.taxonomy_id
  WHERE t.code = _taxonomy_code AND n.deleted_at IS NULL
    AND (
      public.has_permission(auth.uid(), 'admin.access')
      OR auth.role() = 'service_role'
      OR (
        n.status = 'published'::public.category_status
        AND n.visibility = 'public'::public.category_visibility
        AND NOT EXISTS (
          SELECT 1
          FROM public.category_closure c
          JOIN public.category_nodes ancestor ON ancestor.id = c.ancestor_id
          WHERE c.descendant_id = n.id
            AND (ancestor.deleted_at IS NOT NULL
              OR ancestor.status <> 'published'::public.category_status
              OR ancestor.visibility <> 'public'::public.category_visibility)
        )
      )
    )
  ORDER BY n.depth ASC, n.sort_order ASC, n.display_name ASC;
$$;

CREATE OR REPLACE FUNCTION public.get_category_path(_node_id uuid)
RETURNS TABLE (id uuid, slug text, display_name text, depth integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT n.id, n.slug, n.display_name, n.depth
  FROM public.category_closure c
  JOIN public.category_nodes n ON n.id = c.ancestor_id
  WHERE c.descendant_id = _node_id AND n.deleted_at IS NULL
    AND (
      public.has_permission(auth.uid(), 'admin.access')
      OR auth.role() = 'service_role'
      OR NOT EXISTS (
        SELECT 1
        FROM public.category_closure path
        JOIN public.category_nodes ancestor ON ancestor.id = path.ancestor_id
        WHERE path.descendant_id = _node_id
          AND (ancestor.deleted_at IS NOT NULL
            OR ancestor.status <> 'published'::public.category_status
            OR ancestor.visibility <> 'public'::public.category_visibility)
      )
    )
  ORDER BY c.depth DESC;
$$;
-- 1) Make the policy-less internal queue/token tables explicitly server-only.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ai_workflow_queue','oauth_dpop_nonces','webhook_pending_events',
    'oauth_refresh_tokens','oauth_par_requests'
  ] LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename=t) THEN
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
      EXECUTE format(
        'COMMENT ON TABLE public.%I IS %L', t,
        'Internal background-job table. RLS is enabled with no policies on purpose: only the service role (edge functions / cron) may read or write it. Do not add anon/authenticated grants or policies.');
    END IF;
  END LOOP;
END $$;

-- 2) Hide objects from the public data layer when no policy could ever let that role read them.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.oid, c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = r.relname
        AND (p.roles && ARRAY['anon','public']::name[])
    ) THEN
      EXECUTE format('REVOKE SELECT ON public.%I FROM anon', r.relname);
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename = r.relname
        AND (p.roles && ARRAY['authenticated','public']::name[])
    ) THEN
      EXECUTE format('REVOKE SELECT ON public.%I FROM authenticated', r.relname);
    END IF;
  END LOOP;
END $$;

-- 3) Lock down SECURITY DEFINER functions that nothing in the app, policies, or views calls.
DO $$
DECLARE
  r record;
  client_fns text[] := ARRAY[
    'approve_developer_application','assign_tool_to_category','authz_active_break_glass',
    'authz_assign_role','authz_metrics_daily_timeseries','authz_metrics_summary',
    'authz_metrics_top_actors','authz_metrics_top_denies','authz_revoke_role',
    'compute_developer_payouts','confirm_newsletter','create_oauth_app','cs_support_metrics',
    'emit_service_event','get_category_path','get_category_tree','get_community_leaderboard',
    'get_env_config','get_my_oauth_events','get_public_profile','get_public_status_snapshot',
    'get_trending_categories','get_underperforming_categories','increment_coupon_redemption',
    'list_env_configs','log_audit','log_search_query','move_node','page_vitals_daily',
    'recent_critical_errors','redeem_referral','refresh_tool_metrics_daily',
    'reject_developer_application','reorder_siblings','report_client_error',
    'rotate_oauth_app_secret','search_query','sec_verify_audit_chain','seo_count_redirect_hit',
    'seo_health_snapshot','seo_resolve_redirect','subscribe_newsletter','unsubscribe_newsletter',
    'workflow_transition','workspace_seat_limit','workspace_seat_usage'
  ];
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.prokind IN ('f','p')
      AND NOT (p.proname = ANY (client_fns))
      AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
      -- keep functions referenced by RLS policies (evaluated as the calling role)
      AND NOT EXISTS (
        SELECT 1 FROM pg_policies pol
        WHERE pol.schemaname = 'public'
          AND (coalesce(pol.qual,'') || ' ' || coalesce(pol.with_check,'')) LIKE '%' || p.proname || '(%'
      )
      -- keep functions referenced by views
      AND NOT EXISTS (
        SELECT 1 FROM pg_views v
        WHERE v.schemaname = 'public' AND v.definition LIKE '%' || p.proname || '(%'
      )
  LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM anon, authenticated', r.sig);
    EXCEPTION WHEN insufficient_privilege THEN
      RAISE NOTICE 'skipped %', r.sig;
    END;
  END LOOP;
END $$;
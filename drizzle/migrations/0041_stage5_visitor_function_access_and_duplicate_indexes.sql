DO $$
DECLARE r record; n int := 0;
BEGIN
  -- Trigger-only helpers: never called directly.
  FOR r IN SELECT p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
           WHERE ns.nspname = 'public' AND p.prosecdef AND p.prorettype = 'trigger'::regtype
             AND p.proname IN ('_touch_ai_prompt_experiments','award_reputation_badges','cs_emit_health_event','cs_emit_simple_event',
               'cs_emit_ticket_event','emit_execution_outbox_event','pay_block_mutation','seo_emit_document_event',
               'seo_emit_entity_event','seo_emit_redirect_event','seo_emit_relation_event')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    n := n + 1;
  END LOOP;
  IF n <> 11 THEN RAISE EXCEPTION 'expected 11 trigger helpers, found %', n; END IF;

  -- Account-only actions: signed-in users and the server only.
  n := 0;
  FOR r IN SELECT p.oid, p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
           WHERE ns.nspname = 'public' AND p.prosecdef
             AND p.proname IN ('admin_set_user_role','admin_set_user_suspended','approve_developer_application',
               'reject_developer_application','create_oauth_app','rotate_oauth_app_secret','get_my_oauth_events',
               'notif_unread_count','redeem_referral','sec_verify_audit_chain','wh_dashboard_metrics')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', r.sig);
    IF has_function_privilege('anon', r.oid, 'execute') OR NOT has_function_privilege('authenticated', r.oid, 'execute')
       OR NOT has_function_privilege('service_role', r.oid, 'execute') THEN
      RAISE EXCEPTION 'selftest failed for %', r.sig;
    END IF;
    n := n + 1;
  END LOOP;
  IF n <> 11 THEN RAISE EXCEPTION 'expected 11 account-only functions, found %', n; END IF;
END $$;

DO $$
DECLARE pair record;
BEGIN
  FOR pair IN SELECT * FROM (VALUES
      ('listing_installs_listing_workspace_uidx','listing_installs_listing_id_workspace_id_key'),
      ('mon_telemetry_volume_key','mon_telemetry_volume_day_signal_service_slug_environment_key'),
      ('ix_org_memberships_user','idx_org_memberships_user'),
      ('ux_org_memberships_org_user','org_memberships_org_id_user_id_key'),
      ('tool_execution_metrics_daily_tool_day_uidx','tool_execution_metrics_daily_tool_id_day_key')
    ) AS v(drop_name, keep_name)
  LOOP
    IF to_regclass('public.' || pair.keep_name) IS NULL OR to_regclass('public.' || pair.drop_name) IS NULL THEN
      RAISE EXCEPTION 'index pair missing: % / %', pair.drop_name, pair.keep_name;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid = to_regclass('public.' || pair.drop_name)) THEN
      RAISE EXCEPTION 'index % backs a constraint', pair.drop_name;
    END IF;
    IF (SELECT indkey::text || indisunique::text || coalesce(pg_get_expr(indpred, indrelid), '') FROM pg_index WHERE indexrelid = to_regclass('public.' || pair.drop_name))
       IS DISTINCT FROM
       (SELECT indkey::text || indisunique::text || coalesce(pg_get_expr(indpred, indrelid), '') FROM pg_index WHERE indexrelid = to_regclass('public.' || pair.keep_name)) THEN
      RAISE EXCEPTION 'indexes % and % are not identical', pair.drop_name, pair.keep_name;
    END IF;
    EXECUTE format('DROP INDEX public.%I', pair.drop_name);
  END LOOP;
END $$;
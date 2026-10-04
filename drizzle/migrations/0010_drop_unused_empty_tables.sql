-- Remove unused tables, but only those still empty and not referenced by any
-- function, view or foreign key. Anything failing a check is kept.
DO $$
DECLARE
  t text;
  n bigint;
  dropped int := 0;
  kept text[] := '{}';
BEGIN
  FOREACH t IN ARRAY ARRAY['ai_run_artifacts','authz_effective_permissions','authz_ownership_grants','authz_resource_attributes','authz_role_conflicts','billing_webhook_events','blog_post_likes','blog_post_tags','blog_post_views','blog_revisions','category_analytics_daily','category_permissions','category_translations','cms_pages_audit_log','coupon_redemptions','crm_automation_runs','cs_chat_routing_rules','cs_feature_request_comments','cs_ticket_attachments','department_members','doc_feedback','doc_page_links','env_config_history','execution_result_cache','file_folder_closure','follows','media_asset_tags','media_assets_audit_log','media_variants','mkt_affiliate_commissions','mkt_automation_runs','mkt_coupon_campaigns','mkt_email_recipients','mkt_landing_pages','mkt_newsletter_issues','mkt_referrals','mon_check_runs','mon_cron_runs','mon_dependencies','mon_deployments','mon_metric_rollups','mon_queues','mon_service_health','mon_telemetry_volume','mon_workers','notif_campaigns','notif_devices','oncall_shifts','pay_fees','pay_fraud_actions','pay_ledger_lines','pay_operations','pay_reconciliation_items','platform_config_audit_log','postmortems','request_rate_limits','search_documents','seo_canonicals','seo_content_chunks','seo_entity_relations','seo_internal_links','seo_issues','seo_sitemap_partitions','site_settings_history','tool_categories','tool_faqs','tool_related','tool_screenshots','tool_tags','tool_versions','tools_audit_log','webhook_pending_events']
  LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    EXECUTE format('SELECT count(*) FROM public.%I', t) INTO n;
    IF n > 0
    OR EXISTS (
      SELECT 1 FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
      WHERE ns.nspname = 'public' AND p.prosrc ~* ('\m' || t || '\M')
    )
    OR EXISTS (
      SELECT 1 FROM pg_constraint c
      WHERE c.contype = 'f' AND c.confrelid = ('public.' || t)::regclass
        AND c.conrelid <> ('public.' || t)::regclass
    )
    OR EXISTS (
      SELECT 1 FROM pg_depend d JOIN pg_rewrite r ON r.oid = d.objid
      WHERE d.classid = 'pg_rewrite'::regclass
        AND d.refobjid = ('public.' || t)::regclass
        AND r.ev_class <> ('public.' || t)::regclass
    ) THEN
      kept := kept || t;
      CONTINUE;
    END IF;
    EXECUTE format('DROP TABLE public.%I', t);
    dropped := dropped + 1;
  END LOOP;
  RAISE NOTICE 'dropped % tables; kept: %', dropped, kept;
END $$;
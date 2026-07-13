
DO $$
DECLARE
  fn text;
  internal_fns text[] := ARRAY[
    'audit_tools_change()',
    'claim_billing_webhook_event(text,text,text,jsonb)',
    'claim_webhook_delivery_batch(integer)',
    'claim_outbox_batch(integer)',
    'enforce_comment_status()',
    'enforce_openapi_spec_immutability()',
    'enforce_prompt_version_immutability()',
    'enforce_invoice_immutability()',
    'finish_analytics_rollup_job(uuid,bigint,text)',
    'finish_search_reindex_job(uuid,bigint,text)',
    'start_analytics_rollup_job(text,timestamptz,timestamptz)',
    'start_search_reindex_job(text,timestamptz,timestamptz)',
    'mark_notification_dispatch_failed(uuid,text)',
    'mark_notification_dispatch_success(uuid)',
    'mark_webhook_delivery_failed(uuid,text,integer)',
    'mark_webhook_delivery_success(uuid,integer,text)',
    'mark_outbox_dispatched(uuid)',
    'mark_outbox_failed(uuid,text)',
    'notify_ai_run_finished()',
    'notify_forum_post_upvote()',
    'notify_new_blog_comment()',
    'notify_new_follow()',
    'rollup_events_daily(date)',
    'rollup_page_views_daily(date)',
    'run_data_retention()',
    'run_rls_self_test_service()',
    'archive_old_audit_logs(integer)',
    'purge_old_api_request_logs(integer)',
    'purge_old_error_reports(integer)',
    'purge_old_events(integer)',
    'purge_old_page_views(integer)',
    'purge_old_service_logs(integer)',
    'purge_outbox_dispatched(integer)',
    'purge_idempotency_expired()',
    'search_documents_tsv_update()',
    'validate_storage_upload()',
    'validate_workspace_member_role()',
    'handle_new_user()',
    'handle_new_user_role()',
    'handle_new_user_workspace()',
    'rotate_refresh_token(text,text,integer,text,inet)',
    'verify_api_key(text)',
    'emit_service_event(text,text,text,jsonb,uuid)',
    'enqueue_outbox(text,jsonb,text,text)',
    'complete_idempotency_key(text,text,jsonb,text)',
    'claim_idempotency_key(text,text,text,integer,uuid)',
    'log_audit(text,text,text,jsonb)',
    'workflow_transition(uuid,text,text,text)',
    'db_table_stats()',
    'get_env_config(text,text)',
    'list_env_configs(text)',
    'increment_ai_credits(uuid,integer)',
    'report_client_error(text,text,text,jsonb)'
  ];
BEGIN
  FOREACH fn IN ARRAY internal_fns LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', fn);
    EXCEPTION WHEN undefined_function THEN
      RAISE NOTICE 'skip missing %', fn;
    END;
  END LOOP;
END $$;


-- 1. Allow anon/authenticated to execute the role-check helpers used inside RLS policies.
-- These are SECURITY DEFINER and only return booleans; safe to expose EXECUTE.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_config(text) TO anon, authenticated;

-- 2. Revoke EXECUTE from anon/authenticated on admin/internal-only SECURITY DEFINER functions.
DO $$
DECLARE fn text;
BEGIN
  FOR fn IN
    SELECT unnest(ARRAY[
      'public.db_table_stats()',
      'public.archive_old_audit_logs(integer)',
      'public.claim_outbox_batch(integer)',
      'public.mark_outbox_failed(uuid, text)',
      'public.mark_outbox_dispatched(uuid)',
      'public.rollup_events_daily(date)',
      'public.rollup_page_views_daily(date)',
      'public.enqueue_outbox(text, jsonb, text, text)',
      'public.emit_service_event(text, text, text, jsonb, uuid)',
      'public.log_audit(text, text, text, jsonb)',
      'public.check_rate_limit(text, integer, integer)',
      'public.complete_idempotency_key(text, text, jsonb, text)',
      'public.claim_idempotency_key(text, text, text, integer, uuid)',
      'public.increment_ai_credits(uuid, integer)',
      'public.get_env_config(text, text)',
      'public.list_env_configs(text)',
      'public.get_config(text)'
    ])
  LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', fn);
    EXCEPTION WHEN undefined_function THEN NULL;
    END;
  END LOOP;
END $$;

-- 3. Ensure seo_metadata is reachable via Data API for anon reading active rows.
GRANT SELECT ON public.seo_metadata TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_metadata TO authenticated;
GRANT ALL ON public.seo_metadata TO service_role;

-- Simplify public read policy: no role check needed for active metadata.
DROP POLICY IF EXISTS "public read active seo" ON public.seo_metadata;
CREATE POLICY "public read active seo" ON public.seo_metadata
  FOR SELECT
  USING (is_active = true);

-- 4. Revoke anon SELECT on tables that must not be discoverable via GraphQL/Data API pre-auth.
DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT unnest(ARRAY[
      'user_roles','role_permissions','permissions','ai_credits','ai_credit_ledger',
      'ai_runs','audit_logs','audit_log_archives','outbox_events','idempotency_keys',
      'notifications','workspace_members','request_rate_limits','service_events',
      'site_settings_history','env_config_history','api_keys','api_request_logs',
      'email_logs','error_reports','service_logs','webhook_deliveries','webhooks',
      'invoices','payment_methods','subscriptions','workspace_subscriptions'
    ])
  LOOP
    BEGIN
      EXECUTE format('REVOKE SELECT ON public.%I FROM anon', t);
    EXCEPTION WHEN undefined_table THEN NULL;
    END;
  END LOOP;
END $$;

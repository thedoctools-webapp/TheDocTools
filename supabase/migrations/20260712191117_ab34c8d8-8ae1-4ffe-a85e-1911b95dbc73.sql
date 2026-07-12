
-- Legacy backend module removal. Single destructive migration.

-- Billing
DROP TABLE IF EXISTS public.billing_webhook_events CASCADE;
DROP TABLE IF EXISTS public.coupon_redemptions CASCADE;
DROP TABLE IF EXISTS public.coupons CASCADE;
DROP TABLE IF EXISTS public.invoices CASCADE;
DROP TABLE IF EXISTS public.payment_methods CASCADE;
DROP TABLE IF EXISTS public.usage_records CASCADE;
DROP TABLE IF EXISTS public.workspace_subscriptions CASCADE;
DROP TABLE IF EXISTS public.subscriptions CASCADE;
DROP TABLE IF EXISTS public.plan_features CASCADE;
DROP TABLE IF EXISTS public.plans CASCADE;
DROP TABLE IF EXISTS public.pricing_models CASCADE;

DROP FUNCTION IF EXISTS public.redeem_coupon(text, uuid, uuid) CASCADE;
DROP FUNCTION IF EXISTS public.record_usage(text, numeric, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.claim_billing_webhook_event(text, text, jsonb) CASCADE;
DROP FUNCTION IF EXISTS public.mark_billing_webhook_processed(uuid, text) CASCADE;

-- API + developer platform
DROP TABLE IF EXISTS public.api_request_logs CASCADE;
DROP TABLE IF EXISTS public.api_keys CASCADE;
DROP TABLE IF EXISTS public.api_scopes CASCADE;
DROP TABLE IF EXISTS public.openapi_specs CASCADE;
DROP TABLE IF EXISTS public.developer_payouts CASCADE;
DROP TABLE IF EXISTS public.developer_applications CASCADE;
DROP TABLE IF EXISTS public.developers CASCADE;

-- Analytics + telemetry
DROP TABLE IF EXISTS public.page_views_daily CASCADE;
DROP TABLE IF EXISTS public.page_views CASCADE;
DROP TABLE IF EXISTS public.events_daily CASCADE;
DROP TABLE IF EXISTS public.events CASCADE;
DROP TABLE IF EXISTS public.tool_usage_daily CASCADE;
DROP TABLE IF EXISTS public.tool_usage CASCADE;
DROP TABLE IF EXISTS public.analytics_retention_policies CASCADE;
DROP TABLE IF EXISTS public.analytics_rollup_jobs CASCADE;
DROP TABLE IF EXISTS public.service_alert_events CASCADE;
DROP TABLE IF EXISTS public.service_alert_rules CASCADE;
DROP TABLE IF EXISTS public.service_slos CASCADE;
DROP TABLE IF EXISTS public.service_events CASCADE;
DROP TABLE IF EXISTS public.service_logs CASCADE;

-- Files / dashboard project storage
DROP TABLE IF EXISTS public.project_files CASCADE;
DROP TABLE IF EXISTS public.project_runs CASCADE;
DROP TABLE IF EXISTS public.project_shares CASCADE;
DROP TABLE IF EXISTS public.project_versions CASCADE;
DROP TABLE IF EXISTS public.projects CASCADE;

-- Dashboard settings surfaces
DROP TABLE IF EXISTS public.notification_dispatch_jobs CASCADE;
DROP TABLE IF EXISTS public.notification_digests CASCADE;
DROP TABLE IF EXISTS public.notification_unsubscribe_tokens CASCADE;
DROP TABLE IF EXISTS public.notification_preferences CASCADE;
DROP TABLE IF EXISTS public.feature_flag_overrides CASCADE;

DROP FUNCTION IF EXISTS public.unread_notification_count() CASCADE;
DROP FUNCTION IF EXISTS public.mark_notification_read(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.mark_all_notifications_read() CASCADE;
DROP FUNCTION IF EXISTS public.consume_unsubscribe_token(text) CASCADE;

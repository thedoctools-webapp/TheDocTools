
-- =========================================================
-- Phase A: revoke anonymous discoverability from sensitive
-- tables. RLS already blocks reads for anon; removing the
-- SELECT grant also removes them from the GraphQL schema.
-- =========================================================

DO $$
DECLARE
  t text;
  sensitive_tables text[] := ARRAY[
    'api_keys','api_request_logs','api_scopes',
    'webhooks','webhook_deliveries',
    'audit_logs','audit_log_archives',
    'service_logs','error_reports',
    'ai_credits','ai_credit_ledger','ai_runs','ai_prompts','ai_models',
    'invoices','coupons','payment_methods','subscriptions','usage_records',
    'plan_features',
    'workspace_subscriptions','workspace_members','workspaces',
    'projects','project_files','project_runs','project_versions','project_shares',
    'sso_configurations',
    'tenants','tenant_domains','tenant_themes',
    'developer_applications','developer_payouts','openapi_specs',
    'marketplace_listings','listing_versions','listing_installs','listing_reviews','developer_payouts',
    'enterprise_quotes',
    'email_logs','email_templates',
    'feature_flag_overrides',
    'notification_preferences','notifications',
    'user_roles','role_permissions','permissions',
    'bug_reports','feature_requests','feature_request_votes',
    'forum_post_votes',
    'blog_bookmarks','blog_post_likes','blog_revisions',
    'doc_feedback',
    'favorites','recent_tools',
    'follows','user_badges','user_reputation'
  ];
BEGIN
  FOREACH t IN ARRAY sensitive_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t) THEN
      EXECUTE format('REVOKE SELECT ON public.%I FROM anon', t);
    END IF;
  END LOOP;
END $$;

-- =========================================================
-- Lock internal SECURITY DEFINER helpers to service_role.
-- Client callers should never invoke these directly.
-- =========================================================
REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rollup_events_daily(date) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rollup_page_views_daily(date) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_ai_credits(uuid, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_workspace() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_comment_status() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_workspace_member_role() FROM anon, authenticated;

-- has_role / has_permission / is_workspace_member stay callable by authenticated
-- because RLS policies call them via SECURITY DEFINER context.

-- =========================================================
-- Rate limit bucket table for edge function throttling.
-- =========================================================
CREATE TABLE IF NOT EXISTS public.request_rate_limits (
  bucket_key text PRIMARY KEY,
  count integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.request_rate_limits TO service_role;
ALTER TABLE public.request_rate_limits ENABLE ROW LEVEL SECURITY;
-- No policies: service_role bypasses RLS; no client access.

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  _bucket text,
  _limit integer,
  _window_seconds integer DEFAULT 60
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_count integer;
  current_start timestamptz;
BEGIN
  SELECT count, window_start INTO current_count, current_start
  FROM public.request_rate_limits
  WHERE bucket_key = _bucket
  FOR UPDATE;

  IF NOT FOUND OR current_start < now() - make_interval(secs => _window_seconds) THEN
    INSERT INTO public.request_rate_limits (bucket_key, count, window_start)
    VALUES (_bucket, 1, now())
    ON CONFLICT (bucket_key) DO UPDATE
      SET count = 1, window_start = now();
    RETURN true;
  END IF;

  IF current_count >= _limit THEN
    RETURN false;
  END IF;

  UPDATE public.request_rate_limits
     SET count = count + 1
   WHERE bucket_key = _bucket;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;

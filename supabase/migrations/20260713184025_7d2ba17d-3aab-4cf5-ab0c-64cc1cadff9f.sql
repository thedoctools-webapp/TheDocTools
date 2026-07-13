
-- 1. Drop always-true INSERT policies on log tables (writes go through SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS "search_click_log insert" ON public.search_click_log;
DROP POLICY IF EXISTS "search_query_log insert" ON public.search_query_log;

-- 2. Revoke anon/public EXECUTE on internal SECURITY DEFINER functions.
--    Keep anon on public-facing helpers (RLS helpers, invite/newsletter flows,
--    public config, search analytics, feature flags).
DO $$
DECLARE
  fn text;
  internal_fns text[] := ARRAY[
    'audit_tools_change()',
    'claim_billing_webhook_event(text,text,text,jsonb)',
    'claim_webhook_delivery_batch(integer)',
    'enforce_comment_status()',
    'finish_analytics_rollup_job(uuid,bigint,text)',
    'finish_search_reindex_job(uuid,bigint,text)',
    'mark_notification_dispatch_failed(uuid,text)',
    'mark_notification_dispatch_success(uuid)',
    'mark_webhook_delivery_failed(uuid,text,integer)',
    'mark_webhook_delivery_success(uuid,integer,text)',
    'notify_ai_run_finished()',
    'notify_forum_post_upvote()',
    'notify_new_blog_comment()',
    'notify_new_follow()'
  ];
BEGIN
  FOREACH fn IN ARRAY internal_fns LOOP
    BEGIN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', fn);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', fn);
    EXCEPTION WHEN undefined_function THEN
      RAISE NOTICE 'skip missing %', fn;
    END;
  END LOOP;
END $$;

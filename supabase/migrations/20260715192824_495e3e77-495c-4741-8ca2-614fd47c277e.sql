
-- Lock down SECURITY DEFINER functions in public schema.
-- Step 1: Blanket revoke EXECUTE from PUBLIC and anon on every SECURITY DEFINER function in public.
DO $$
DECLARE r record; sig text;
BEGIN
  FOR r IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
  LOOP
    sig := format('public.%I(%s)', r.proname, r.args);
    EXECUTE 'REVOKE EXECUTE ON FUNCTION ' || sig || ' FROM PUBLIC';
    EXECUTE 'REVOKE EXECUTE ON FUNCTION ' || sig || ' FROM anon';
    EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO service_role';
  END LOOP;
END $$;

-- Step 2: Re-grant EXECUTE to anon for functions that are legitimately public (pre-auth flows).
DO $$
DECLARE r record; sig text;
  whitelist text[] := ARRAY[
    'confirm_newsletter','unsubscribe_newsletter','subscribe_newsletter',
    'get_public_config','get_public_profile','get_public_status_snapshot',
    'get_category_tree','get_category_path',
    'get_trending_categories','get_underperforming_categories','search_categories',
    'log_search_query','log_search_click',
    'accept_workspace_invite','get_workspace_invite',
    'redeem_referral'
  ];
BEGIN
  FOR r IN
    SELECT p.oid, p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef = true
      AND p.proname = ANY(whitelist)
  LOOP
    sig := format('public.%I(%s)', r.proname, r.args);
    EXECUTE 'GRANT EXECUTE ON FUNCTION ' || sig || ' TO anon';
  END LOOP;
END $$;

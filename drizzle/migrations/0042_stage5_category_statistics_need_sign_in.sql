DO $$
DECLARE r record; n int := 0;
BEGIN
  FOR r IN SELECT p.oid, p.oid::regprocedure AS sig FROM pg_proc p JOIN pg_namespace ns ON ns.oid = p.pronamespace
           WHERE ns.nspname = 'public' AND p.proname IN ('get_trending_categories','get_underperforming_categories')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', r.sig);
    IF has_function_privilege('anon', r.oid, 'execute') OR NOT has_function_privilege('authenticated', r.oid, 'execute') THEN
      RAISE EXCEPTION 'selftest failed for %', r.sig;
    END IF;
    n := n + 1;
  END LOOP;
  IF n <> 2 THEN RAISE EXCEPTION 'expected 2 functions, found %', n; END IF;
END $$;
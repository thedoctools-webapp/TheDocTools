CREATE OR REPLACE FUNCTION public.ensure_ai_starter_credits(_user_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  created_rows integer;
  current_balance numeric;
BEGIN
  INSERT INTO public.ai_credits (user_id, balance, lifetime_granted, lifetime_used)
    VALUES (_user_id, 100, 100, 0)
    ON CONFLICT (user_id) DO NOTHING;
  GET DIAGNOSTICS created_rows = ROW_COUNT;
  IF created_rows > 0 THEN
    INSERT INTO public.ai_credit_ledger (user_id, delta, reason)
      VALUES (_user_id, 100, 'starter_grant');
  END IF;
  SELECT balance INTO current_balance FROM public.ai_credits WHERE user_id = _user_id;
  RETURN current_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.refund_ai_credits(_user_id uuid, _amount numeric, _reason text, _ref_id uuid DEFAULT NULL)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE new_balance numeric;
BEGIN
  IF _amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  UPDATE public.ai_credits
    SET balance = balance + _amount,
        lifetime_used = GREATEST(0, lifetime_used - _amount),
        updated_at = now()
    WHERE user_id = _user_id
    RETURNING balance INTO new_balance;
  IF new_balance IS NULL THEN RAISE EXCEPTION 'no_credit_record'; END IF;
  INSERT INTO public.ai_credit_ledger (user_id, delta, reason, ref_id)
    VALUES (_user_id, _amount, _reason, _ref_id);
  RETURN new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_ai_starter_credits(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_ai_credits(uuid, numeric, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_ai_starter_credits(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_ai_credits(uuid, numeric, text, uuid) TO service_role;

DO $$
DECLARE
  u uuid;
  results jsonb := '[]'::jsonb;
  passed integer := 0;
  failed integer := 0;
  ok boolean;
  n numeric;
  rec record;
BEGIN
  SELECT id INTO u FROM auth.users au
    WHERE NOT EXISTS (SELECT 1 FROM public.ai_credits c WHERE c.user_id = au.id) LIMIT 1;
  IF u IS NULL THEN RAISE EXCEPTION 'self-test needs a user without a credit record'; END IF;

  BEGIN
    n := public.ensure_ai_starter_credits(u);
    results := results || jsonb_build_object('case', 'first use grants 100 starter credits', 'pass', n = 100);

    n := public.ensure_ai_starter_credits(u);
    ok := n = 100 AND (SELECT count(*) FROM public.ai_credit_ledger WHERE user_id = u AND reason = 'starter_grant') = 1;
    results := results || jsonb_build_object('case', 'starter credits are granted once only', 'pass', ok);

    n := public.debit_ai_credits(u, 1, 'selftest', NULL);
    results := results || jsonb_build_object('case', 'a run takes one credit', 'pass', n = 99);

    n := public.refund_ai_credits(u, 1, 'selftest_refund', NULL);
    ok := n = 100 AND (SELECT lifetime_used FROM public.ai_credits WHERE user_id = u) = 0;
    results := results || jsonb_build_object('case', 'a failed run hands the credit back', 'pass', ok);

    UPDATE public.ai_credits SET balance = 0 WHERE user_id = u;
    ok := false;
    BEGIN
      PERFORM public.debit_ai_credits(u, 1, 'selftest', NULL);
    EXCEPTION WHEN OTHERS THEN ok := SQLERRM = 'insufficient_credits';
    END;
    results := results || jsonb_build_object('case', 'an empty balance is refused', 'pass', ok);

    n := public.ensure_ai_starter_credits(u);
    results := results || jsonb_build_object('case', 'an empty balance is not topped up again', 'pass', n = 0);

    PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    SET LOCAL ROLE authenticated;
    ok := false;
    BEGIN
      PERFORM public.ensure_ai_starter_credits(u);
    EXCEPTION WHEN insufficient_privilege THEN ok := true;
    END;
    RESET ROLE;
    results := results || jsonb_build_object('case', 'a signed-in user cannot grant themselves starter credits', 'pass', ok);

    SET LOCAL ROLE authenticated;
    ok := false;
    BEGIN
      PERFORM public.refund_ai_credits(u, 50, 'x', NULL);
    EXCEPTION WHEN insufficient_privilege THEN ok := true;
    END;
    RESET ROLE;
    results := results || jsonb_build_object('case', 'a signed-in user cannot refund themselves credits', 'pass', ok);

    RAISE EXCEPTION 'selftest_rollback';
  EXCEPTION WHEN OTHERS THEN
    RESET ROLE;
    IF SQLERRM <> 'selftest_rollback' THEN RAISE; END IF;
  END;

  FOR rec IN SELECT (value->>'pass')::boolean AS pass FROM jsonb_array_elements(results) LOOP
    IF rec.pass THEN passed := passed + 1; ELSE failed := failed + 1; END IF;
  END LOOP;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
    VALUES ('stage8_ai_credits_charged_before_use', passed, failed, results);
  IF failed > 0 OR passed <> 8 THEN
    RAISE EXCEPTION 'self-test failed: % passed, % failed: %', passed, failed, results;
  END IF;
END $$;
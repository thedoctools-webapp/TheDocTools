-- Per-visitor request limit for submissions that reach the database directly.
CREATE OR REPLACE FUNCTION public.visitor_request_allowed(_scope text, _limit integer, _window_seconds integer DEFAULT 60)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
DECLARE
  _role text := coalesce(auth.role(), '');
  _hdr jsonb;
  _fwd text[];
  _who text;
BEGIN
  -- Server-side work (service role, scheduled jobs, migrations) is not a visitor.
  IF _role NOT IN ('anon', 'authenticated') THEN RETURN true; END IF;
  IF auth.uid() IS NOT NULL THEN
    _who := 'user:' || auth.uid()::text;
  ELSE
    BEGIN
      _hdr := nullif(current_setting('request.headers', true), '')::jsonb;
    EXCEPTION WHEN OTHERS THEN _hdr := NULL;
    END;
    -- The platform's own header first; otherwise the LAST forwarded entry,
    -- because earlier entries can be typed by the sender.
    _who := nullif(trim(_hdr->>'cf-connecting-ip'), '');
    IF _who IS NULL THEN
      _fwd := string_to_array(coalesce(_hdr->>'x-forwarded-for', ''), ',');
      _who := nullif(trim(_fwd[array_length(_fwd, 1)]), '');
    END IF;
    _who := 'visitor:' || left(coalesce(_who, 'unknown'), 64);
  END IF;
  RETURN public.check_rate_limit(_scope || ':' || _who, _limit, _window_seconds);
END $fn$;
REVOKE ALL ON FUNCTION public.visitor_request_allowed(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.visitor_request_allowed(text, integer, integer) TO service_role;

-- Row trigger: argument 1 = rows per minute, argument 2 = 'skip' (drop the row quietly) or 'refuse'.
CREATE OR REPLACE FUNCTION public.limit_visitor_inserts()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF public.visitor_request_allowed('db:' || TG_TABLE_NAME, TG_ARGV[0]::integer, 60) THEN
    RETURN NEW;
  END IF;
  IF TG_ARGV[1] = 'skip' THEN RETURN NULL; END IF;
  RAISE EXCEPTION 'Too many requests. Please try again in a minute.' USING ERRCODE = 'P0001';
END $fn$;
REVOKE ALL ON FUNCTION public.limit_visitor_inserts() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.enterprise_quotes;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.enterprise_quotes
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('5', 'refuse');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.newsletter_subscribers;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('5', 'refuse');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.cs_chats;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.cs_chats
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('10', 'refuse');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.cs_chat_messages;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.cs_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('60', 'refuse');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.cs_kb_article_feedback;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.cs_kb_article_feedback
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('30', 'refuse');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.error_reports;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.error_reports
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('30', 'skip');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.cs_kb_article_views;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.cs_kb_article_views
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('120', 'skip');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.search_query_log;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.search_query_log
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('60', 'skip');
DROP TRIGGER IF EXISTS limit_visitor_inserts ON public.tool_usage_stats;
CREATE TRIGGER limit_visitor_inserts BEFORE INSERT ON public.tool_usage_stats
  FOR EACH ROW EXECUTE FUNCTION public.limit_visitor_inserts('120', 'skip');

CREATE OR REPLACE FUNCTION public.seo_count_redirect_hit(_source text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $fn$
BEGIN
  IF NOT public.visitor_request_allowed('rpc:redirect-hit', 120, 60) THEN RETURN; END IF;
  UPDATE public.seo_redirects
     SET hit_count = hit_count + 1, last_hit_at = now()
   WHERE source_path = _source;
END $fn$;

-- Self-test as simulated visitors; all test data (counters included) is rolled back.
DO $do$
DECLARE
  me name := current_user;
  u1 uuid := 'e538acde-53f3-48c6-9a78-21d7de56b4cc'; -- ordinary user
  res jsonb := '[]'::jsonb; n bigint; msg text; i int;
  _passed int; _failed int; _bad text;
BEGIN
  BEGIN
    -- L-1: visitor A runs a tool 125 times in a minute; only 120 are counted and none errors.
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
    PERFORM set_config('request.headers', '{"cf-connecting-ip":"203.0.113.250"}', true);
    SET LOCAL ROLE anon;
    FOR i IN 1..125 LOOP PERFORM public.increment_tool_usage('sectest-limit-tool'); END LOOP;
    EXECUTE format('set local role %I', me);
    SELECT run_count INTO n FROM public.tool_usage_stats WHERE tool_slug = 'sectest-limit-tool';
    res := res || jsonb_build_object('id','L-1','what','visitor over the limit is not counted further','ok', n = 120, 'got', n);

    -- L-2: the same visitor types a made-up forwarded address; still their own counter.
    PERFORM set_config('request.headers', '{"x-forwarded-for":"9.9.9.9, 203.0.113.250"}', true);
    SET LOCAL ROLE anon;
    PERFORM public.increment_tool_usage('sectest-limit-tool');
    EXECUTE format('set local role %I', me);
    SELECT run_count INTO n FROM public.tool_usage_stats WHERE tool_slug = 'sectest-limit-tool';
    res := res || jsonb_build_object('id','L-2','what','typed forwarded address opens no new counter','ok', n = 120, 'got', n);

    -- L-3: a different visitor is not affected.
    PERFORM set_config('request.headers', '{"cf-connecting-ip":"203.0.113.251"}', true);
    SET LOCAL ROLE anon;
    PERFORM public.increment_tool_usage('sectest-limit-tool');
    EXECUTE format('set local role %I', me);
    SELECT run_count INTO n FROM public.tool_usage_stats WHERE tool_slug = 'sectest-limit-tool';
    res := res || jsonb_build_object('id','L-3','what','another visitor is still counted','ok', n = 121, 'got', n);

    -- L-4: a signed-in person at visitor A's address has their own counter.
    PERFORM set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
    PERFORM set_config('request.headers', '{"cf-connecting-ip":"203.0.113.250"}', true);
    SET LOCAL ROLE authenticated;
    PERFORM public.increment_tool_usage('sectest-limit-tool');
    EXECUTE format('set local role %I', me);
    SELECT run_count INTO n FROM public.tool_usage_stats WHERE tool_slug = 'sectest-limit-tool';
    res := res || jsonb_build_object('id','L-4','what','signed-in person is counted by account','ok', n = 122, 'got', n);

    -- L-5: server-side work is never limited.
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.headers', '', true);
    FOR i IN 1..130 LOOP PERFORM public.increment_tool_usage('sectest-limit-tool'); END LOOP;
    SELECT run_count INTO n FROM public.tool_usage_stats WHERE tool_slug = 'sectest-limit-tool';
    res := res || jsonb_build_object('id','L-5','what','server-side work is not limited','ok', n = 252, 'got', n);

    -- L-6 / L-7: newsletter sign-up, five accepted then refused with a clear message.
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
    PERFORM set_config('request.headers', '{"cf-connecting-ip":"203.0.113.252"}', true);
    SET LOCAL ROLE anon;
    FOR i IN 1..5 LOOP PERFORM public.subscribe_newsletter('sectest-limit-' || i || '@example.com', 'sectest'); END LOOP;
    msg := 'accepted';
    BEGIN
      PERFORM public.subscribe_newsletter('sectest-limit-6@example.com', 'sectest');
    EXCEPTION WHEN OTHERS THEN msg := SQLERRM;
    END;
    EXECUTE format('set local role %I', me);
    SELECT count(*) INTO n FROM public.newsletter_subscribers WHERE email LIKE 'sectest-limit-%@example.com';
    res := res || jsonb_build_object('id','L-6','what','five sign-ups in a minute are accepted','ok', n = 5, 'got', n);
    res := res || jsonb_build_object('id','L-7','what','the sixth sign-up is refused','ok', msg LIKE 'Too many requests%', 'got', msg);

    -- L-8 / L-9: visitors cannot call the counters themselves (to use up someone else's).
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
    SET LOCAL ROLE anon;
    msg := 'allowed';
    BEGIN PERFORM public.visitor_request_allowed('db:enterprise_quotes', 1, 60);
    EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
    res := res || jsonb_build_object('id','L-8','what','visitor cannot call the limit helper','ok', msg = 'denied', 'got', msg);
    msg := 'allowed';
    BEGIN PERFORM public.check_rate_limit('share-password:x', 1, 60);
    EXCEPTION WHEN insufficient_privilege THEN msg := 'denied'; END;
    res := res || jsonb_build_object('id','L-9','what','visitor cannot call the counter','ok', msg = 'denied', 'got', msg);
    EXECUTE format('set local role %I', me);
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.headers', '', true);

    RAISE EXCEPTION 'undo test data' USING ERRCODE = 'TS001';
  EXCEPTION WHEN SQLSTATE 'TS001' THEN
    EXECUTE format('set local role %I', me);
    PERFORM set_config('request.jwt.claims', '', true);
    PERFORM set_config('request.headers', '', true);
  END;

  SELECT count(*) FILTER (WHERE (e->>'ok')::boolean), count(*) FILTER (WHERE NOT (e->>'ok')::boolean),
         string_agg((e->>'id') || ': ' || (e->>'got'), ' | ') FILTER (WHERE NOT (e->>'ok')::boolean)
  INTO _passed, _failed, _bad FROM jsonb_array_elements(res) e;
  IF _failed > 0 OR _passed <> 9 THEN
    RAISE EXCEPTION 'request-limit self-test failed (% of %): %', _failed, _passed + _failed, _bad;
  END IF;
  INSERT INTO public.security_test_runs (suite, passed, failed, results)
  VALUES ('visitor-request-limits-2026-12-16', _passed, _failed, res);
END $do$;
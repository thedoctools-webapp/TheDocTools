
-- =====================================================================
-- PHASE 7 | Enterprise Webhook Platform
-- =====================================================================

-- ---------- helpers -------------------------------------------------
CREATE OR REPLACE FUNCTION public.wh_is_org_member(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _org IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.org_memberships m
    WHERE m.org_id = _org AND m.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.wh_is_org_admin(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR (
    _org IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.org_memberships m
      WHERE m.org_id = _org AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
    ));
$$;

CREATE OR REPLACE FUNCTION public.wh_touch()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- ---------- 1. event registry ---------------------------------------
CREATE TABLE public.wh_event_defs (
  event_type    text PRIMARY KEY,
  category      text NOT NULL,
  version       int  NOT NULL DEFAULT 1,
  description   text,
  payload_schema jsonb NOT NULL DEFAULT '{}'::jsonb,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','deprecated','archived')),
  classification text NOT NULL DEFAULT 'internal' CHECK (classification IN ('public','internal','confidential','restricted')),
  retention_days int NOT NULL DEFAULT 90,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wh_event_defs TO authenticated, anon;
GRANT ALL ON public.wh_event_defs TO service_role;
ALTER TABLE public.wh_event_defs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "registry readable" ON public.wh_event_defs FOR SELECT USING (true);
CREATE POLICY "admins manage registry" ON public.wh_event_defs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER wh_event_defs_touch BEFORE UPDATE ON public.wh_event_defs
  FOR EACH ROW EXECUTE FUNCTION public.wh_touch();

-- ---------- 2. events -----------------------------------------------
CREATE TABLE public.wh_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type   text NOT NULL,
  event_version int NOT NULL DEFAULT 1,
  tenant_id    uuid,
  org_id       uuid,
  environment  text NOT NULL DEFAULT 'production' CHECK (environment IN ('production','staging','development')),
  resource_id  text,
  actor_id     uuid,
  request_id   text,
  trace_id     text,
  data         jsonb NOT NULL DEFAULT '{}'::jsonb,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedup_key    text,
  occurred_at  timestamptz NOT NULL DEFAULT now(),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX wh_events_dedup ON public.wh_events (dedup_key) WHERE dedup_key IS NOT NULL;
CREATE INDEX wh_events_type_time ON public.wh_events (event_type, occurred_at DESC);
CREATE INDEX wh_events_org_time ON public.wh_events (org_id, occurred_at DESC);
CREATE INDEX wh_events_data_gin ON public.wh_events USING gin (data jsonb_path_ops);
GRANT SELECT ON public.wh_events TO authenticated;
GRANT ALL ON public.wh_events TO service_role;
ALTER TABLE public.wh_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read events" ON public.wh_events FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

-- ---------- 3. subscriptions ----------------------------------------
CREATE TABLE public.wh_subscriptions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id        uuid REFERENCES public.orgs(id) ON DELETE CASCADE,
  tenant_id     uuid,
  api_app_id    uuid,
  name          text NOT NULL DEFAULT 'Webhook endpoint',
  url           text NOT NULL,
  description   text,
  event_types   text[] NOT NULL DEFAULT '{}',
  filters       jsonb NOT NULL DEFAULT '{}'::jsonb,
  environment   text NOT NULL DEFAULT 'production' CHECK (environment IN ('production','staging','development')),
  status        text NOT NULL DEFAULT 'pending_verification'
                CHECK (status IN ('pending_verification','active','paused','suspended','disabled')),
  payload_version int NOT NULL DEFAULT 1,
  priority      text NOT NULL DEFAULT 'standard' CHECK (priority IN ('high','standard','low')),
  max_attempts  int NOT NULL DEFAULT 8 CHECK (max_attempts BETWEEN 1 AND 20),
  timeout_ms    int NOT NULL DEFAULT 10000 CHECK (timeout_ms BETWEEN 1000 AND 30000),
  backoff_base_ms int NOT NULL DEFAULT 30000,
  backoff_max_ms  int NOT NULL DEFAULT 21600000,
  rate_limit_per_minute int NOT NULL DEFAULT 600,
  concurrency_limit int NOT NULL DEFAULT 4,
  verification_method text NOT NULL DEFAULT 'challenge' CHECK (verification_method IN ('challenge','signed','test_event','trusted_admin')),
  verification_token text,
  verified_at   timestamptz,
  paused_at     timestamptz,
  suspended_at  timestamptz,
  suspend_reason text,
  deleted_at    timestamptz,
  created_by    uuid,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wh_subs_org ON public.wh_subscriptions (org_id) WHERE deleted_at IS NULL;
CREATE INDEX wh_subs_active ON public.wh_subscriptions (status) WHERE deleted_at IS NULL;
CREATE INDEX wh_subs_types ON public.wh_subscriptions USING gin (event_types);
GRANT SELECT, INSERT, UPDATE ON public.wh_subscriptions TO authenticated;
GRANT ALL ON public.wh_subscriptions TO service_role;
ALTER TABLE public.wh_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read subs" ON public.wh_subscriptions FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id)));
CREATE POLICY "org admins insert subs" ON public.wh_subscriptions FOR INSERT TO authenticated
  WITH CHECK (public.wh_is_org_admin(org_id));
CREATE POLICY "org admins update subs" ON public.wh_subscriptions FOR UPDATE TO authenticated
  USING (public.wh_is_org_admin(org_id)) WITH CHECK (public.wh_is_org_admin(org_id));
CREATE TRIGGER wh_subs_touch BEFORE UPDATE ON public.wh_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.wh_touch();

-- secrets live apart: no client grants at all
CREATE TABLE public.wh_subscription_secrets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.wh_subscriptions(id) ON DELETE CASCADE,
  secret          text NOT NULL,
  key_version     int NOT NULL DEFAULT 1,
  active          boolean NOT NULL DEFAULT true,
  expires_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wh_secrets_sub ON public.wh_subscription_secrets (subscription_id, active);
GRANT ALL ON public.wh_subscription_secrets TO service_role;
ALTER TABLE public.wh_subscription_secrets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service only secrets" ON public.wh_subscription_secrets FOR ALL TO service_role
  USING (true) WITH CHECK (true);

-- ---------- 4. deliveries + attempts --------------------------------
CREATE TABLE public.wh_deliveries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id        uuid NOT NULL REFERENCES public.wh_events(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL REFERENCES public.wh_subscriptions(id) ON DELETE CASCADE,
  org_id          uuid,
  event_type      text NOT NULL,
  queue           text NOT NULL DEFAULT 'standard'
                  CHECK (queue IN ('high','standard','low','retry','delayed','replay','failed')),
  priority        int NOT NULL DEFAULT 100,
  status          text NOT NULL DEFAULT 'queued'
                  CHECK (status IN ('queued','delivering','succeeded','failed','dead','canceled')),
  attempt         int NOT NULL DEFAULT 0,
  max_attempts    int NOT NULL DEFAULT 8,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  locked_at       timestamptz,
  locked_by       text,
  http_status     int,
  latency_ms      int,
  error_class     text,
  last_error      text,
  delivered_at    timestamptz,
  replay_of       uuid REFERENCES public.wh_deliveries(id) ON DELETE SET NULL,
  replay_request_id uuid,
  idempotency_key text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX wh_deliveries_idem ON public.wh_deliveries (idempotency_key);
CREATE INDEX wh_deliveries_claim ON public.wh_deliveries (priority, next_attempt_at)
  WHERE status IN ('queued','failed');
CREATE INDEX wh_deliveries_sub_time ON public.wh_deliveries (subscription_id, created_at DESC);
CREATE INDEX wh_deliveries_org_time ON public.wh_deliveries (org_id, created_at DESC);
CREATE INDEX wh_deliveries_event ON public.wh_deliveries (event_id);
GRANT SELECT ON public.wh_deliveries TO authenticated;
GRANT ALL ON public.wh_deliveries TO service_role;
ALTER TABLE public.wh_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read deliveries" ON public.wh_deliveries FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id));
CREATE TRIGGER wh_deliveries_touch BEFORE UPDATE ON public.wh_deliveries
  FOR EACH ROW EXECUTE FUNCTION public.wh_touch();

CREATE TABLE public.wh_delivery_attempts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id   uuid NOT NULL REFERENCES public.wh_deliveries(id) ON DELETE CASCADE,
  subscription_id uuid NOT NULL,
  org_id        uuid,
  attempt       int NOT NULL,
  request_at    timestamptz NOT NULL DEFAULT now(),
  response_at   timestamptz,
  http_status   int,
  latency_ms    int,
  error_class   text,
  error         text,
  response_snippet text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wh_attempts_delivery ON public.wh_delivery_attempts (delivery_id, attempt);
CREATE INDEX wh_attempts_sub_time ON public.wh_delivery_attempts (subscription_id, created_at DESC);
GRANT SELECT ON public.wh_delivery_attempts TO authenticated;
GRANT ALL ON public.wh_delivery_attempts TO service_role;
ALTER TABLE public.wh_delivery_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read attempts" ON public.wh_delivery_attempts FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id));

-- ---------- 5. endpoint health --------------------------------------
CREATE TABLE public.wh_endpoint_health (
  subscription_id uuid PRIMARY KEY REFERENCES public.wh_subscriptions(id) ON DELETE CASCADE,
  org_id        uuid,
  window_start  timestamptz NOT NULL DEFAULT now(),
  total         int NOT NULL DEFAULT 0,
  succeeded     int NOT NULL DEFAULT 0,
  failed        int NOT NULL DEFAULT 0,
  timeouts      int NOT NULL DEFAULT 0,
  retries       int NOT NULL DEFAULT 0,
  p95_latency_ms int,
  success_rate  numeric(5,2),
  health_score  numeric(5,2),
  state         text NOT NULL DEFAULT 'unknown' CHECK (state IN ('unknown','healthy','degraded','unhealthy','suspended')),
  consecutive_failures int NOT NULL DEFAULT 0,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.wh_endpoint_health TO authenticated;
GRANT ALL ON public.wh_endpoint_health TO service_role;
ALTER TABLE public.wh_endpoint_health ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read health" ON public.wh_endpoint_health FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id));

-- ---------- 6. replay requests --------------------------------------
CREATE TABLE public.wh_replay_requests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid,
  requested_by    uuid,
  mode            text NOT NULL CHECK (mode IN ('event','delivery','failed','subscription','event_type','time_range')),
  subscription_id uuid REFERENCES public.wh_subscriptions(id) ON DELETE CASCADE,
  event_id        uuid,
  delivery_id     uuid,
  event_type      text,
  from_ts         timestamptz,
  to_ts           timestamptz,
  status          text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending','running','completed','failed')),
  created_count   int NOT NULL DEFAULT 0,
  error           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wh_replays_org ON public.wh_replay_requests (org_id, created_at DESC);
GRANT SELECT ON public.wh_replay_requests TO authenticated;
GRANT ALL ON public.wh_replay_requests TO service_role;
ALTER TABLE public.wh_replay_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read replays" ON public.wh_replay_requests FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id));

-- ---------- 7. audit -------------------------------------------------
CREATE TABLE public.wh_audit_logs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id          uuid,
  subscription_id uuid,
  actor_id        uuid,
  action          text NOT NULL,
  detail          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wh_audit_org_time ON public.wh_audit_logs (org_id, created_at DESC);
GRANT SELECT ON public.wh_audit_logs TO authenticated;
GRANT ALL ON public.wh_audit_logs TO service_role;
ALTER TABLE public.wh_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read wh audit" ON public.wh_audit_logs FOR SELECT TO authenticated
  USING (public.wh_is_org_member(org_id) OR public.wh_is_org_admin(org_id));

-- =====================================================================
-- ROUTING / MATCHING
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_event_matches(_filters jsonb, _event public.wh_events)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE k text; v jsonb; actual jsonb;
BEGIN
  IF _filters IS NULL OR _filters = '{}'::jsonb THEN RETURN true; END IF;
  FOR k, v IN SELECT * FROM jsonb_each(_filters) LOOP
    actual := CASE k
      WHEN 'org_id'      THEN to_jsonb(_event.org_id)
      WHEN 'tenant_id'   THEN to_jsonb(_event.tenant_id)
      WHEN 'actor_id'    THEN to_jsonb(_event.actor_id)
      WHEN 'resource_id' THEN to_jsonb(_event.resource_id)
      WHEN 'environment' THEN to_jsonb(_event.environment)
      WHEN 'event_type'  THEN to_jsonb(_event.event_type)
      ELSE COALESCE(_event.data -> k, _event.metadata -> k)
    END;
    IF jsonb_typeof(v) = 'array' THEN
      IF actual IS NULL OR NOT (v @> jsonb_build_array(actual)) THEN RETURN false; END IF;
    ELSE
      IF actual IS DISTINCT FROM v THEN RETURN false; END IF;
    END IF;
  END LOOP;
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION public.wh_publish_event(
  _event_type text,
  _data jsonb DEFAULT '{}'::jsonb,
  _org_id uuid DEFAULT NULL,
  _tenant_id uuid DEFAULT NULL,
  _resource_id text DEFAULT NULL,
  _actor_id uuid DEFAULT NULL,
  _metadata jsonb DEFAULT '{}'::jsonb,
  _environment text DEFAULT 'production',
  _request_id text DEFAULT NULL,
  _trace_id text DEFAULT NULL,
  _dedup_key text DEFAULT NULL
) RETURNS TABLE (event_id uuid, deliveries int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE def public.wh_event_defs; ev public.wh_events; n int := 0; existing uuid;
BEGIN
  SELECT * INTO def FROM public.wh_event_defs WHERE event_type = _event_type;
  IF def.event_type IS NULL OR def.status IN ('archived') THEN
    RAISE EXCEPTION 'unregistered_event_type:%', _event_type;
  END IF;

  IF _dedup_key IS NOT NULL THEN
    SELECT id INTO existing FROM public.wh_events WHERE dedup_key = _dedup_key;
    IF existing IS NOT NULL THEN RETURN QUERY SELECT existing, 0; RETURN; END IF;
  END IF;

  INSERT INTO public.wh_events (event_type, event_version, tenant_id, org_id, environment,
    resource_id, actor_id, request_id, trace_id, data, metadata, dedup_key)
  VALUES (_event_type, def.version, _tenant_id, _org_id, _environment,
    _resource_id, _actor_id, _request_id, _trace_id, COALESCE(_data,'{}'::jsonb),
    COALESCE(_metadata,'{}'::jsonb), _dedup_key)
  RETURNING * INTO ev;

  INSERT INTO public.wh_deliveries (event_id, subscription_id, org_id, event_type, queue, priority,
      max_attempts, idempotency_key)
  SELECT ev.id, s.id, s.org_id, ev.event_type,
         CASE s.priority WHEN 'high' THEN 'high' WHEN 'low' THEN 'low' ELSE 'standard' END,
         CASE s.priority WHEN 'high' THEN 10 WHEN 'low' THEN 500 ELSE 100 END,
         s.max_attempts,
         ev.id::text || ':' || s.id::text || ':0'
  FROM public.wh_subscriptions s
  WHERE s.deleted_at IS NULL
    AND s.status = 'active'
    AND s.verified_at IS NOT NULL
    AND s.environment = ev.environment
    AND (s.org_id IS NULL OR ev.org_id IS NULL OR s.org_id = ev.org_id)
    AND (_event_type = ANY(s.event_types) OR '*' = ANY(s.event_types))
    AND public.wh_event_matches(s.filters, ev)
  ON CONFLICT (idempotency_key) DO NOTHING;

  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN QUERY SELECT ev.id, n;
END; $$;
REVOKE ALL ON FUNCTION public.wh_publish_event(text,jsonb,uuid,uuid,text,uuid,jsonb,text,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_publish_event(text,jsonb,uuid,uuid,text,uuid,jsonb,text,text,text,text) TO service_role;

-- =====================================================================
-- QUEUE: claim with per-subscription concurrency + rate limits
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_claim_deliveries(_limit int DEFAULT 25, _worker text DEFAULT 'worker')
RETURNS SETOF public.wh_deliveries
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH inflight AS (
    SELECT subscription_id, count(*) AS c FROM public.wh_deliveries
    WHERE status = 'delivering' AND locked_at > now() - interval '2 minutes'
    GROUP BY 1
  ),
  recent AS (
    SELECT subscription_id, count(*) AS c FROM public.wh_delivery_attempts
    WHERE created_at > now() - interval '1 minute' GROUP BY 1
  ),
  cand AS (
    SELECT d.id FROM public.wh_deliveries d
    JOIN public.wh_subscriptions s ON s.id = d.subscription_id
    LEFT JOIN inflight i ON i.subscription_id = d.subscription_id
    LEFT JOIN recent r ON r.subscription_id = d.subscription_id
    WHERE d.status IN ('queued','failed')
      AND d.next_attempt_at <= now()
      AND s.status = 'active' AND s.deleted_at IS NULL
      AND COALESCE(i.c,0) < s.concurrency_limit
      AND COALESCE(r.c,0) < s.rate_limit_per_minute
    ORDER BY d.priority ASC, d.next_attempt_at ASC
    LIMIT _limit
    FOR UPDATE OF d SKIP LOCKED
  )
  UPDATE public.wh_deliveries d
     SET status = 'delivering', locked_at = now(), locked_by = _worker,
         attempt = d.attempt + 1
   WHERE d.id IN (SELECT id FROM cand)
  RETURNING d.*;
END; $$;
REVOKE ALL ON FUNCTION public.wh_claim_deliveries(int,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_claim_deliveries(int,text) TO service_role;

-- record an attempt outcome + drive retry / dead-letter + health
CREATE OR REPLACE FUNCTION public.wh_record_attempt(
  _delivery_id uuid,
  _http_status int,
  _latency_ms int,
  _error_class text DEFAULT NULL,
  _error text DEFAULT NULL,
  _response_snippet text DEFAULT NULL,
  _retry_after_s int DEFAULT NULL
) RETURNS public.wh_deliveries
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.wh_deliveries; s public.wh_subscriptions; ok boolean; retryable boolean;
        backoff bigint; jitter numeric; new_status text; nxt timestamptz;
BEGIN
  SELECT * INTO d FROM public.wh_deliveries WHERE id = _delivery_id FOR UPDATE;
  IF d.id IS NULL THEN RAISE EXCEPTION 'delivery_not_found'; END IF;
  SELECT * INTO s FROM public.wh_subscriptions WHERE id = d.subscription_id;

  ok := _http_status IS NOT NULL AND _http_status >= 200 AND _http_status < 300;
  retryable := (NOT ok) AND (
      _http_status IS NULL                      -- network / dns / tls / timeout
      OR _http_status IN (408, 425, 429)
      OR _http_status >= 500
  );

  INSERT INTO public.wh_delivery_attempts (delivery_id, subscription_id, org_id, attempt,
    response_at, http_status, latency_ms, error_class, error, response_snippet)
  VALUES (d.id, d.subscription_id, d.org_id, d.attempt, now(), _http_status, _latency_ms,
    _error_class, left(_error, 500), left(_response_snippet, 500));

  IF ok THEN
    new_status := 'succeeded'; nxt := d.next_attempt_at;
  ELSIF retryable AND d.attempt < d.max_attempts THEN
    backoff := LEAST(COALESCE(s.backoff_base_ms,30000)::bigint * power(2, GREATEST(d.attempt-1,0))::bigint,
                     COALESCE(s.backoff_max_ms,21600000)::bigint);
    jitter := 0.75 + random() * 0.5;
    IF _retry_after_s IS NOT NULL AND _retry_after_s > 0 THEN
      nxt := now() + make_interval(secs => LEAST(_retry_after_s, 3600));
    ELSE
      nxt := now() + make_interval(secs => (backoff * jitter) / 1000.0);
    END IF;
    new_status := 'failed';
  ELSE
    new_status := 'dead'; nxt := d.next_attempt_at;
  END IF;

  UPDATE public.wh_deliveries SET
    status = new_status,
    queue = CASE WHEN new_status = 'failed' THEN 'retry' WHEN new_status = 'dead' THEN 'failed' ELSE queue END,
    next_attempt_at = nxt,
    locked_at = NULL, locked_by = NULL,
    http_status = _http_status, latency_ms = _latency_ms,
    error_class = _error_class, last_error = left(_error, 500),
    delivered_at = CASE WHEN ok THEN now() ELSE delivered_at END
  WHERE id = d.id RETURNING * INTO d;

  INSERT INTO public.wh_endpoint_health (subscription_id, org_id, total, succeeded, failed, timeouts,
      retries, consecutive_failures, last_success_at, last_failure_at, updated_at)
  VALUES (d.subscription_id, d.org_id, 1, CASE WHEN ok THEN 1 ELSE 0 END, CASE WHEN ok THEN 0 ELSE 1 END,
      CASE WHEN _error_class = 'timeout' THEN 1 ELSE 0 END,
      CASE WHEN new_status = 'failed' THEN 1 ELSE 0 END,
      CASE WHEN ok THEN 0 ELSE 1 END,
      CASE WHEN ok THEN now() ELSE NULL END, CASE WHEN ok THEN NULL ELSE now() END, now())
  ON CONFLICT (subscription_id) DO UPDATE SET
    total = public.wh_endpoint_health.total + 1,
    succeeded = public.wh_endpoint_health.succeeded + CASE WHEN ok THEN 1 ELSE 0 END,
    failed = public.wh_endpoint_health.failed + CASE WHEN ok THEN 0 ELSE 1 END,
    timeouts = public.wh_endpoint_health.timeouts + CASE WHEN _error_class = 'timeout' THEN 1 ELSE 0 END,
    retries = public.wh_endpoint_health.retries + CASE WHEN new_status = 'failed' THEN 1 ELSE 0 END,
    consecutive_failures = CASE WHEN ok THEN 0 ELSE public.wh_endpoint_health.consecutive_failures + 1 END,
    last_success_at = CASE WHEN ok THEN now() ELSE public.wh_endpoint_health.last_success_at END,
    last_failure_at = CASE WHEN ok THEN public.wh_endpoint_health.last_failure_at ELSE now() END,
    updated_at = now();

  RETURN d;
END; $$;
REVOKE ALL ON FUNCTION public.wh_record_attempt(uuid,int,int,text,text,text,int) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_record_attempt(uuid,int,int,text,text,text,int) TO service_role;

-- =====================================================================
-- HEALTH RECALC + AUTO-SUSPEND
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_recompute_endpoint_health()
RETURNS TABLE (evaluated int, suspended int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int := 0; sus int := 0;
BEGIN
  WITH w AS (
    SELECT a.subscription_id,
           count(*) AS total,
           count(*) FILTER (WHERE a.http_status BETWEEN 200 AND 299) AS ok,
           count(*) FILTER (WHERE a.error_class = 'timeout') AS tmo,
           percentile_disc(0.95) WITHIN GROUP (ORDER BY a.latency_ms) AS p95
    FROM public.wh_delivery_attempts a
    WHERE a.created_at > now() - interval '1 hour'
    GROUP BY 1
  )
  UPDATE public.wh_endpoint_health h SET
    window_start = now() - interval '1 hour',
    p95_latency_ms = w.p95,
    success_rate = round((w.ok::numeric / NULLIF(w.total,0)) * 100, 2),
    health_score = round(GREATEST(0, (w.ok::numeric / NULLIF(w.total,0)) * 100
                    - (w.tmo::numeric / NULLIF(w.total,0)) * 20), 2),
    state = CASE
              WHEN h.state = 'suspended' THEN 'suspended'
              WHEN w.total = 0 THEN 'unknown'
              WHEN (w.ok::numeric / w.total) >= 0.95 THEN 'healthy'
              WHEN (w.ok::numeric / w.total) >= 0.75 THEN 'degraded'
              ELSE 'unhealthy' END,
    updated_at = now()
  FROM w WHERE w.subscription_id = h.subscription_id;
  GET DIAGNOSTICS n = ROW_COUNT;

  WITH bad AS (
    SELECT h.subscription_id FROM public.wh_endpoint_health h
    JOIN public.wh_subscriptions s ON s.id = h.subscription_id
    WHERE s.status = 'active' AND h.consecutive_failures >= 25
  ), upd AS (
    UPDATE public.wh_subscriptions s
       SET status = 'suspended', suspended_at = now(),
           suspend_reason = 'Auto-suspended: 25 consecutive failed deliveries'
     WHERE s.id IN (SELECT subscription_id FROM bad) RETURNING s.id, s.org_id
  )
  INSERT INTO public.wh_audit_logs (org_id, subscription_id, action, detail)
  SELECT org_id, id, 'WebhookEndpointSuspended', jsonb_build_object('reason','consecutive_failures')
  FROM upd;
  GET DIAGNOSTICS sus = ROW_COUNT;

  UPDATE public.wh_endpoint_health SET state = 'suspended'
   WHERE subscription_id IN (SELECT id FROM public.wh_subscriptions WHERE status = 'suspended');

  RETURN QUERY SELECT n, sus;
END; $$;
REVOKE ALL ON FUNCTION public.wh_recompute_endpoint_health() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_recompute_endpoint_health() TO service_role;

-- =====================================================================
-- REPLAY
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_replay(
  _mode text,
  _org_id uuid DEFAULT NULL,
  _subscription_id uuid DEFAULT NULL,
  _event_id uuid DEFAULT NULL,
  _delivery_id uuid DEFAULT NULL,
  _event_type text DEFAULT NULL,
  _from_ts timestamptz DEFAULT NULL,
  _to_ts timestamptz DEFAULT NULL,
  _limit int DEFAULT 500,
  _actor uuid DEFAULT NULL
) RETURNS public.wh_replay_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE req public.wh_replay_requests; n int := 0;
BEGIN
  INSERT INTO public.wh_replay_requests (org_id, requested_by, mode, subscription_id, event_id,
    delivery_id, event_type, from_ts, to_ts, status)
  VALUES (_org_id, _actor, _mode, _subscription_id, _event_id, _delivery_id, _event_type,
    _from_ts, _to_ts, 'running')
  RETURNING * INTO req;

  WITH src AS (
    SELECT d.* FROM public.wh_deliveries d
    WHERE (_org_id IS NULL OR d.org_id = _org_id)
      AND (_subscription_id IS NULL OR d.subscription_id = _subscription_id)
      AND (_event_id IS NULL OR d.event_id = _event_id)
      AND (_delivery_id IS NULL OR d.id = _delivery_id)
      AND (_event_type IS NULL OR d.event_type = _event_type)
      AND (_from_ts IS NULL OR d.created_at >= _from_ts)
      AND (_to_ts IS NULL OR d.created_at <= _to_ts)
      AND (_mode <> 'failed' OR d.status IN ('failed','dead'))
    ORDER BY d.created_at DESC
    LIMIT GREATEST(1, LEAST(_limit, 5000))
  )
  INSERT INTO public.wh_deliveries (event_id, subscription_id, org_id, event_type, queue, priority,
    max_attempts, replay_of, replay_request_id, idempotency_key)
  SELECT s.event_id, s.subscription_id, s.org_id, s.event_type, 'replay', 200, s.max_attempts,
         s.id, req.id, s.event_id::text || ':' || s.subscription_id::text || ':' || req.id::text
  FROM src s
  ON CONFLICT (idempotency_key) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;

  UPDATE public.wh_replay_requests SET status = 'completed', created_count = n
   WHERE id = req.id RETURNING * INTO req;

  INSERT INTO public.wh_audit_logs (org_id, subscription_id, actor_id, action, detail)
  VALUES (_org_id, _subscription_id, _actor, 'WebhookReplayRequested',
          jsonb_build_object('mode', _mode, 'created', n));
  RETURN req;
END; $$;
REVOKE ALL ON FUNCTION public.wh_replay(text,uuid,uuid,uuid,uuid,text,timestamptz,timestamptz,int,uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_replay(text,uuid,uuid,uuid,uuid,text,timestamptz,timestamptz,int,uuid) TO service_role;

-- =====================================================================
-- RETENTION / CLEANUP
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_cleanup()
RETURNS TABLE (attempts_deleted int, deliveries_deleted int, events_deleted int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a int; d int; e int;
BEGIN
  DELETE FROM public.wh_delivery_attempts WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS a = ROW_COUNT;
  DELETE FROM public.wh_deliveries WHERE status = 'succeeded' AND created_at < now() - interval '30 days';
  GET DIAGNOSTICS d = ROW_COUNT;
  DELETE FROM public.wh_events e2 WHERE e2.created_at < now() - interval '90 days'
    AND NOT EXISTS (SELECT 1 FROM public.wh_deliveries x WHERE x.event_id = e2.id);
  GET DIAGNOSTICS e = ROW_COUNT;
  -- release stale locks (worker crash / graceful-shutdown recovery)
  UPDATE public.wh_deliveries SET status = 'failed', locked_at = NULL, locked_by = NULL,
         next_attempt_at = now()
   WHERE status = 'delivering' AND locked_at < now() - interval '5 minutes';
  RETURN QUERY SELECT a, d, e;
END; $$;
REVOKE ALL ON FUNCTION public.wh_cleanup() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wh_cleanup() TO service_role;

-- =====================================================================
-- DASHBOARD METRICS (org-scoped, safe for clients)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.wh_dashboard_metrics(_org uuid, _hours int DEFAULT 24)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE res jsonb;
BEGIN
  IF NOT (public.wh_is_org_member(_org) OR public.wh_is_org_admin(_org)) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  SELECT jsonb_build_object(
    'window_hours', _hours,
    'subscriptions', (SELECT count(*) FROM public.wh_subscriptions s WHERE s.org_id = _org AND s.deleted_at IS NULL),
    'active_subscriptions', (SELECT count(*) FROM public.wh_subscriptions s WHERE s.org_id = _org AND s.status='active' AND s.deleted_at IS NULL),
    'events', (SELECT count(*) FROM public.wh_events e WHERE e.org_id = _org AND e.created_at > now() - make_interval(hours => _hours)),
    'deliveries', (SELECT count(*) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.created_at > now() - make_interval(hours => _hours)),
    'succeeded', (SELECT count(*) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.status='succeeded' AND d.created_at > now() - make_interval(hours => _hours)),
    'failed', (SELECT count(*) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.status IN ('failed') AND d.created_at > now() - make_interval(hours => _hours)),
    'dead', (SELECT count(*) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.status='dead' AND d.created_at > now() - make_interval(hours => _hours)),
    'queue_depth', (SELECT count(*) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.status IN ('queued','failed')),
    'retries', (SELECT COALESCE(sum(GREATEST(d.attempt-1,0)),0) FROM public.wh_deliveries d WHERE d.org_id = _org AND d.created_at > now() - make_interval(hours => _hours)),
    'p95_latency_ms', (SELECT percentile_disc(0.95) WITHIN GROUP (ORDER BY a.latency_ms) FROM public.wh_delivery_attempts a WHERE a.org_id = _org AND a.created_at > now() - make_interval(hours => _hours))
  ) INTO res;
  RETURN res;
END; $$;
GRANT EXECUTE ON FUNCTION public.wh_dashboard_metrics(uuid,int) TO authenticated, service_role;

-- =====================================================================
-- EVENT REGISTRY SEED
-- =====================================================================
INSERT INTO public.wh_event_defs (event_type, category, description) VALUES
  ('user.created','users','A new user account was created'),
  ('user.updated','users','A user profile changed'),
  ('user.deleted','users','A user account was deleted'),
  ('org.created','organizations','An organization was created'),
  ('org.member.added','organizations','A member joined an organization'),
  ('org.member.removed','organizations','A member left an organization'),
  ('tool.execution.started','tools','A tool execution started'),
  ('tool.execution.completed','tools','A tool execution completed successfully'),
  ('tool.execution.failed','tools','A tool execution failed'),
  ('file.uploaded','files','A file finished uploading'),
  ('file.processed','files','A file finished processing'),
  ('file.deleted','files','A file was deleted'),
  ('file.shared','files','A file share link was created'),
  ('storage.quota.exceeded','storage','A storage quota was exceeded'),
  ('ai.request.completed','ai','An AI request completed'),
  ('ai.request.failed','ai','An AI request failed'),
  ('ai.budget.exceeded','ai','An AI budget threshold was crossed'),
  ('subscription.created','billing','A billing subscription was created'),
  ('subscription.updated','billing','A billing subscription changed'),
  ('subscription.canceled','billing','A billing subscription was canceled'),
  ('invoice.created','billing','An invoice was issued'),
  ('payment.completed','payments','A payment succeeded'),
  ('payment.failed','payments','A payment failed'),
  ('api.key.created','api','An API key was created'),
  ('api.key.revoked','api','An API key was revoked'),
  ('analytics.report.ready','analytics','An analytics export is ready'),
  ('security.alert','security','A security alert was raised'),
  ('security.login.suspicious','security','A suspicious sign-in was detected'),
  ('workflow.started','workflows','A workflow run started'),
  ('workflow.completed','workflows','A workflow run completed'),
  ('workflow.failed','workflows','A workflow run failed'),
  ('workflow.approval.requested','workflows','A workflow needs human approval'),
  ('webhook.endpoint.unhealthy','webhooks','An endpoint was flagged unhealthy'),
  ('webhook.test','webhooks','Synthetic test event')
ON CONFLICT (event_type) DO NOTHING;


-- ============================================================
-- Wave 4 | Client error reporting RPC (fixes 409 on error_reports)
-- ============================================================
CREATE OR REPLACE FUNCTION public.report_client_error(
  _fingerprint text,
  _message text,
  _stack text DEFAULT NULL,
  _metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _fingerprint IS NULL OR length(_fingerprint) = 0 THEN
    RETURN;
  END IF;
  IF _message IS NULL OR length(_message) = 0 OR length(_message) > 500 THEN
    RETURN;
  END IF;

  INSERT INTO public.error_reports (fingerprint, service, message, stack, metadata, count, first_seen_at, last_seen_at)
  VALUES (_fingerprint, 'web', _message, LEFT(COALESCE(_stack, ''), 5000), COALESCE(_metadata, '{}'::jsonb), 1, now(), now())
  ON CONFLICT (fingerprint) DO UPDATE
    SET count = public.error_reports.count + 1,
        last_seen_at = now(),
        stack = COALESCE(EXCLUDED.stack, public.error_reports.stack),
        metadata = public.error_reports.metadata || EXCLUDED.metadata;
END;
$$;

REVOKE ALL ON FUNCTION public.report_client_error(text, text, text, jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.report_client_error(text, text, text, jsonb) TO anon, authenticated;

-- ============================================================
-- Wave 4 | SLO catalog
-- ============================================================
CREATE TABLE IF NOT EXISTS public.service_slos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  metric text NOT NULL,                 -- e.g. 'edge.rest-v1.availability'
  target_pct numeric(6,3) NOT NULL,     -- e.g. 99.900
  window_days integer NOT NULL DEFAULT 30,
  current_pct numeric(6,3),
  error_budget_remaining_pct numeric(6,3),
  measured_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  owner text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (target_pct > 0 AND target_pct <= 100)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_slos TO authenticated;
GRANT ALL ON public.service_slos TO service_role;
ALTER TABLE public.service_slos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage SLOs" ON public.service_slos
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER trg_service_slos_updated
  BEFORE UPDATE ON public.service_slos
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed the baseline SLO catalog (idempotent).
INSERT INTO public.service_slos (slug, name, metric, target_pct, window_days, description) VALUES
  ('api-availability',    'REST API availability',       'edge.rest-v1.availability',  99.900, 30, 'Non-5xx responses over rolling 30d.'),
  ('api-latency-p95',     'REST API p95 latency <500ms', 'edge.rest-v1.latency.p95',   95.000, 30, 'Share of requests below 500ms p95.'),
  ('ai-run-success',      'AI run success rate',         'ai.runs.success_rate',       99.000, 30, 'Successful ai_runs / total.'),
  ('ai-run-latency-p95',  'AI run p95 latency <8s',      'ai.runs.latency.p95',        90.000, 30, 'Share of runs completing under 8s.'),
  ('outbox-drain',        'Outbox drain within 5m',      'outbox.drain_within_5m',     99.000, 30, 'Events dispatched within 5 minutes of enqueue.'),
  ('web-lcp',             'Web LCP p75 < 2.5s',          'web.vitals.lcp.p75',         90.000, 30, 'Share of page views with good LCP.')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- Wave 4 | Alert rules + fired-events log
-- ============================================================
CREATE TABLE IF NOT EXISTS public.service_alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  metric text NOT NULL,
  comparator text NOT NULL CHECK (comparator IN ('<', '<=', '>', '>=', '==', '!=')),
  threshold numeric(14,4) NOT NULL,
  window_seconds integer NOT NULL DEFAULT 300,
  severity text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  notify_channels text[] NOT NULL DEFAULT '{email}',
  is_active boolean NOT NULL DEFAULT true,
  slo_id uuid REFERENCES public.service_slos(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_alert_rules TO authenticated;
GRANT ALL ON public.service_alert_rules TO service_role;
ALTER TABLE public.service_alert_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage alert rules" ON public.service_alert_rules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER trg_service_alert_rules_updated
  BEFORE UPDATE ON public.service_alert_rules
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.service_alert_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid REFERENCES public.service_alert_rules(id) ON DELETE SET NULL,
  slug text NOT NULL,
  severity text NOT NULL,
  metric text NOT NULL,
  observed_value numeric(14,4),
  threshold numeric(14,4),
  status text NOT NULL DEFAULT 'firing' CHECK (status IN ('firing', 'resolved', 'suppressed')),
  fired_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_alert_events_fired_at ON public.service_alert_events (fired_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_events_slug ON public.service_alert_events (slug, fired_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.service_alert_events TO authenticated;
GRANT ALL ON public.service_alert_events TO service_role;
ALTER TABLE public.service_alert_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view alert events" ON public.service_alert_events
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Admins resolve alert events" ON public.service_alert_events
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

-- Seed baseline alert rules.
INSERT INTO public.service_alert_rules (slug, name, metric, comparator, threshold, severity, notify_channels)
VALUES
  ('outbox-backlog',       'Outbox pending backlog',       'outbox.pending',                  '>',  100,   'warning',  '{email}'),
  ('outbox-failed',        'Outbox failed events',         'outbox.failed',                   '>',  5,     'critical', '{email}'),
  ('error-report-spike',   'Client error rate spike',      'client.error.rate_per_min',       '>',  20,    'warning',  '{email}'),
  ('rls-self-test-fail',   'RLS self-test failing',        'rls.self_test.failures',          '>',  0,     'critical', '{email}'),
  ('ai-run-failure-spike', 'AI run failure spike',         'ai.runs.failure_rate_5m',         '>',  10,    'warning',  '{email}')
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- Wave 4 | Consolidated retention job (nightly via pg_cron)
-- ============================================================
CREATE OR REPLACE FUNCTION public.run_data_retention()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  logs_removed int := 0;
  events_removed int := 0;
  api_removed int := 0;
  pv_removed int := 0;
  err_removed int := 0;
  outbox_removed int := 0;
  rl_removed int := 0;
  idem_removed int := 0;
BEGIN
  DELETE FROM public.service_logs      WHERE created_at   < now() - interval '7 days';   GET DIAGNOSTICS logs_removed   = ROW_COUNT;
  DELETE FROM public.events            WHERE created_at   < now() - interval '90 days';  GET DIAGNOSTICS events_removed = ROW_COUNT;
  DELETE FROM public.api_request_logs  WHERE created_at   < now() - interval '30 days';  GET DIAGNOSTICS api_removed    = ROW_COUNT;
  DELETE FROM public.page_views        WHERE created_at   < now() - interval '90 days';  GET DIAGNOSTICS pv_removed     = ROW_COUNT;
  DELETE FROM public.error_reports     WHERE last_seen_at < now() - interval '60 days' AND resolved = true;
  GET DIAGNOSTICS err_removed = ROW_COUNT;
  DELETE FROM public.outbox_events
    WHERE status = 'dispatched'
      AND COALESCE(dispatched_at, updated_at) < now() - interval '7 days';
  GET DIAGNOSTICS outbox_removed = ROW_COUNT;
  DELETE FROM public.request_rate_limits WHERE window_start < now() - interval '24 hours';
  GET DIAGNOSTICS rl_removed = ROW_COUNT;
  DELETE FROM public.idempotency_keys   WHERE expires_at    < now() - interval '1 hour';
  GET DIAGNOSTICS idem_removed = ROW_COUNT;

  INSERT INTO public.service_logs (name, level, message, meta)
  VALUES (
    'data_retention',
    'info',
    'Nightly data retention completed',
    jsonb_build_object(
      'service_logs', logs_removed,
      'events', events_removed,
      'api_request_logs', api_removed,
      'page_views', pv_removed,
      'error_reports', err_removed,
      'outbox_events', outbox_removed,
      'request_rate_limits', rl_removed,
      'idempotency_keys', idem_removed
    )
  );

  RETURN jsonb_build_object(
    'service_logs', logs_removed,
    'events', events_removed,
    'api_request_logs', api_removed,
    'page_views', pv_removed,
    'error_reports', err_removed,
    'outbox_events', outbox_removed,
    'request_rate_limits', rl_removed,
    'idempotency_keys', idem_removed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_data_retention() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.run_data_retention() TO service_role;

-- Schedule nightly at 03:15 UTC (idempotent unschedule/reschedule).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('data_retention_nightly') WHERE EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'data_retention_nightly'
    );
    PERFORM cron.schedule('data_retention_nightly', '15 3 * * *', $cmd$SELECT public.run_data_retention();$cmd$);
  END IF;
END $$;

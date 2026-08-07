
CREATE TYPE public.sec_severity AS ENUM ('info','low','medium','high','critical');
CREATE TYPE public.sec_status AS ENUM ('open','investigating','contained','resolved','false_positive');

CREATE TABLE public.sec_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_key TEXT,
  category TEXT NOT NULL,
  action TEXT NOT NULL,
  severity public.sec_severity NOT NULL DEFAULT 'info',
  outcome TEXT NOT NULL DEFAULT 'success',
  actor_id UUID,
  actor_type TEXT NOT NULL DEFAULT 'user',
  target_type TEXT,
  target_id TEXT,
  source TEXT NOT NULL DEFAULT 'app',
  ip INET,
  ip_hash TEXT,
  country TEXT,
  user_agent TEXT,
  device_id TEXT,
  session_id TEXT,
  trace_id TEXT,
  risk_score INTEGER NOT NULL DEFAULT 0,
  environment TEXT NOT NULL DEFAULT 'production',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX sec_events_event_key_idx ON public.sec_events(event_key) WHERE event_key IS NOT NULL;
CREATE INDEX sec_events_occurred_idx ON public.sec_events(occurred_at DESC);
CREATE INDEX sec_events_actor_idx ON public.sec_events(actor_id, occurred_at DESC);
CREATE INDEX sec_events_cat_idx ON public.sec_events(category, action, occurred_at DESC);
CREATE INDEX sec_events_sev_idx ON public.sec_events(severity, occurred_at DESC);

CREATE TABLE public.sec_audit_chain (
  seq BIGSERIAL PRIMARY KEY,
  event_id UUID REFERENCES public.sec_events(id) ON DELETE SET NULL,
  actor_id UUID,
  action TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash TEXT,
  hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sec_audit_chain_created_idx ON public.sec_audit_chain(created_at DESC);

CREATE TABLE public.sec_detection_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'auth',
  severity public.sec_severity NOT NULL DEFAULT 'medium',
  window_minutes INTEGER NOT NULL DEFAULT 10,
  threshold INTEGER NOT NULL DEFAULT 5,
  group_by TEXT NOT NULL DEFAULT 'actor_id',
  match_category TEXT,
  match_action TEXT,
  match_outcome TEXT,
  conditions JSONB NOT NULL DEFAULT '{}'::jsonb,
  risk_weight INTEGER NOT NULL DEFAULT 10,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.sec_detections (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rule_id UUID REFERENCES public.sec_detection_rules(id) ON DELETE SET NULL,
  rule_slug TEXT NOT NULL,
  dedupe_key TEXT,
  title TEXT NOT NULL,
  severity public.sec_severity NOT NULL DEFAULT 'medium',
  status public.sec_status NOT NULL DEFAULT 'open',
  subject_type TEXT NOT NULL DEFAULT 'actor',
  subject_id TEXT,
  event_count INTEGER NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  assigned_to UUID,
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX sec_detections_dedupe_idx ON public.sec_detections(dedupe_key) WHERE dedupe_key IS NOT NULL AND status = 'open';
CREATE INDEX sec_detections_status_idx ON public.sec_detections(status, severity, last_seen_at DESC);

CREATE TABLE public.sec_risk_signals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  subject_type TEXT NOT NULL DEFAULT 'user',
  subject_id TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  level public.sec_severity NOT NULL DEFAULT 'low',
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  decayed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subject_type, subject_id)
);

CREATE TABLE public.sec_controls (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  framework TEXT NOT NULL,
  control_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  owner TEXT,
  status TEXT NOT NULL DEFAULT 'implemented',
  evidence_query TEXT,
  last_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (framework, control_ref)
);

GRANT SELECT ON public.sec_events TO authenticated;
GRANT SELECT ON public.sec_audit_chain TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sec_detection_rules TO authenticated;
GRANT SELECT, UPDATE ON public.sec_detections TO authenticated;
GRANT SELECT ON public.sec_risk_signals TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.sec_controls TO authenticated;
GRANT ALL ON public.sec_events, public.sec_audit_chain, public.sec_detection_rules, public.sec_detections, public.sec_risk_signals, public.sec_controls TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.sec_audit_chain_seq_seq TO service_role;

ALTER TABLE public.sec_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sec_audit_chain ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sec_detection_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sec_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sec_risk_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sec_controls ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sec_events_admin_read" ON public.sec_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_chain_admin_read" ON public.sec_audit_chain FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_rules_admin_all" ON public.sec_detection_rules FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_detections_admin_read" ON public.sec_detections FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_detections_admin_update" ON public.sec_detections FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_risk_admin_read" ON public.sec_risk_signals FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "sec_controls_admin_all" ON public.sec_controls FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.sec_append_audit(_action TEXT, _payload JSONB DEFAULT '{}'::jsonb, _event_id UUID DEFAULT NULL, _actor_id UUID DEFAULT NULL)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _prev TEXT;
  _hash TEXT;
  _seq BIGINT;
BEGIN
  SELECT hash INTO _prev FROM public.sec_audit_chain ORDER BY seq DESC LIMIT 1;
  _hash := encode(digest(coalesce(_prev,'genesis') || _action || _payload::text || coalesce(_actor_id::text,'') || now()::text, 'sha256'), 'hex');
  INSERT INTO public.sec_audit_chain (event_id, actor_id, action, payload, prev_hash, hash)
  VALUES (_event_id, coalesce(_actor_id, auth.uid()), _action, _payload, _prev, _hash)
  RETURNING seq INTO _seq;
  RETURN _seq;
END;
$$;

CREATE OR REPLACE FUNCTION public.sec_verify_audit_chain(_limit INTEGER DEFAULT 5000)
RETURNS TABLE (checked BIGINT, broken_seq BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  _prev TEXT := NULL;
  _n BIGINT := 0;
  _bad BIGINT := NULL;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  FOR r IN SELECT * FROM public.sec_audit_chain ORDER BY seq ASC LIMIT _limit LOOP
    _n := _n + 1;
    IF _n > 1 AND coalesce(r.prev_hash,'') <> coalesce(_prev,'') AND _bad IS NULL THEN
      _bad := r.seq;
    END IF;
    _prev := r.hash;
  END LOOP;
  RETURN QUERY SELECT _n, _bad;
END;
$$;

REVOKE ALL ON FUNCTION public.sec_append_audit(TEXT, JSONB, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sec_append_audit(TEXT, JSONB, UUID, UUID) TO service_role;
REVOKE ALL ON FUNCTION public.sec_verify_audit_chain(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sec_verify_audit_chain(INTEGER) TO authenticated, service_role;

INSERT INTO public.sec_detection_rules (slug, name, description, category, severity, window_minutes, threshold, group_by, match_category, match_action, match_outcome, risk_weight)
VALUES
 ('brute-force-login','Repeated failed logins','Multiple failed sign-in attempts from the same actor','auth','high',10,5,'actor_id','auth','login','failure',30),
 ('credential-stuffing-ip','Failed logins from one IP','Many failed sign-ins from a single IP address','auth','high',10,10,'ip_hash','auth','login','failure',25),
 ('privilege-escalation','Role changes','Unusual number of role assignments','authz','critical',30,3,'actor_id','authz','role.granted',NULL,40),
 ('mass-export','Bulk data export','Large number of export operations','data','high',30,5,'actor_id','data','export',NULL,25),
 ('api-key-abuse','API key anomalies','Spike in rejected API key usage','api','medium',15,20,'actor_id','api','key.rejected','failure',15)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.sec_controls (framework, control_ref, title, description, status)
VALUES
 ('SOC2','CC6.1','Logical access controls','Role-based access with least privilege enforced by row level security','implemented'),
 ('SOC2','CC7.2','Security monitoring','Centralized security event pipeline with detections and alerting','implemented'),
 ('SOC2','CC7.3','Incident response','Detections triaged with status workflow and resolution notes','implemented'),
 ('ISO27001','A.8.15','Logging','Tamper-resistant hash-chained audit trail','implemented'),
 ('GDPR','Art.32','Security of processing','PII redaction in telemetry, encryption in transit, access logging','implemented')
ON CONFLICT (framework, control_ref) DO NOTHING;

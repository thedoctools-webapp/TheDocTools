
CREATE TABLE IF NOT EXISTS public.mon_logs (
  id uuid primary key default gen_random_uuid(),
  log_id text not null,
  timestamp timestamptz not null default now(),
  severity text not null,
  service text not null,
  module text,
  environment text not null default 'production',
  version text,
  deployment_id text,
  host text,
  container text,
  process text,
  message text not null,
  metadata jsonb,
  error_name text,
  error_message text,
  error_stack text,
  fingerprint text,
  trace_id text,
  span_id text,
  parent_span_id text,
  request_id text,
  correlation_id text,
  user_id uuid,
  organization_id uuid,
  tenant_id uuid,
  created_at timestamptz not null default now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mon_logs_log_id_key ON public.mon_logs(log_id);
CREATE INDEX IF NOT EXISTS mon_logs_ts_idx ON public.mon_logs(timestamp desc);
CREATE INDEX IF NOT EXISTS mon_logs_trace_idx ON public.mon_logs(trace_id);
CREATE INDEX IF NOT EXISTS mon_logs_fp_idx ON public.mon_logs(fingerprint, timestamp desc);
GRANT ALL ON public.mon_logs TO service_role;
ALTER TABLE public.mon_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_logs admin read" ON public.mon_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.mon_metric_points (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null,
  value double precision not null,
  unit text,
  timestamp timestamptz not null default now(),
  service text not null,
  environment text not null default 'production',
  route text,
  attributes jsonb,
  created_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS mon_metric_points_name_ts_idx ON public.mon_metric_points(name, timestamp desc);
GRANT ALL ON public.mon_metric_points TO service_role;
ALTER TABLE public.mon_metric_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_metric_points admin read" ON public.mon_metric_points FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.mon_spans (
  id uuid primary key default gen_random_uuid(),
  trace_id text not null,
  span_id text not null,
  parent_span_id text,
  name text not null,
  kind text not null default 'internal',
  service text not null,
  environment text not null default 'production',
  start_time timestamptz not null,
  end_time timestamptz not null,
  duration_ms double precision not null,
  status text not null default 'ok',
  status_message text,
  attributes jsonb,
  request_id text,
  correlation_id text,
  user_id uuid,
  organization_id uuid,
  tenant_id uuid,
  created_at timestamptz not null default now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mon_spans_span_key ON public.mon_spans(trace_id, span_id);
CREATE INDEX IF NOT EXISTS mon_spans_start_idx ON public.mon_spans(start_time desc);
CREATE INDEX IF NOT EXISTS mon_spans_slow_idx ON public.mon_spans(duration_ms desc);
GRANT ALL ON public.mon_spans TO service_role;
ALTER TABLE public.mon_spans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_spans admin read" ON public.mon_spans FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.mon_events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timestamp timestamptz not null default now(),
  service text not null,
  environment text not null default 'production',
  severity text,
  attributes jsonb,
  trace_id text,
  span_id text,
  request_id text,
  correlation_id text,
  user_id uuid,
  organization_id uuid,
  tenant_id uuid,
  created_at timestamptz not null default now()
);
CREATE INDEX IF NOT EXISTS mon_events_name_ts_idx ON public.mon_events(name, timestamp desc);
GRANT ALL ON public.mon_events TO service_role;
ALTER TABLE public.mon_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_events admin read" ON public.mon_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

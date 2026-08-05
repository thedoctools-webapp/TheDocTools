-- ============ SERVICE REGISTRY ============
CREATE TABLE public.mon_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'service',
  tier text NOT NULL DEFAULT 'standard',
  owner_team text,
  environment text NOT NULL DEFAULT 'production',
  version text,
  repo_path text,
  depends_on text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  is_critical boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mon_services TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mon_services TO authenticated;
GRANT ALL ON public.mon_services TO service_role;
ALTER TABLE public.mon_services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_services_read_all" ON public.mon_services FOR SELECT USING (true);
CREATE POLICY "mon_services_admin_write" ON public.mon_services FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.mon_service_health (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid NOT NULL REFERENCES public.mon_services(id) ON DELETE CASCADE,
  environment text NOT NULL DEFAULT 'production',
  status text NOT NULL DEFAULT 'unknown',
  version text,
  message text,
  latency_ms integer,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0,
  dependency_health jsonb NOT NULL DEFAULT '{}',
  checked_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_id, environment)
);
GRANT SELECT ON public.mon_service_health TO anon;
GRANT SELECT ON public.mon_service_health TO authenticated;
GRANT ALL ON public.mon_service_health TO service_role;
ALTER TABLE public.mon_service_health ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_service_health_read_all" ON public.mon_service_health FOR SELECT USING (true);
CREATE POLICY "mon_service_health_admin_write" ON public.mon_service_health FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ CHECKS ============
CREATE TABLE public.mon_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id uuid REFERENCES public.mon_services(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  check_type text NOT NULL DEFAULT 'dependency',
  target text,
  timeout_ms integer NOT NULL DEFAULT 5000,
  interval_seconds integer NOT NULL DEFAULT 60,
  degraded_latency_ms integer,
  failure_threshold integer NOT NULL DEFAULT 3,
  is_public boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mon_checks TO authenticated;
GRANT ALL ON public.mon_checks TO service_role;
ALTER TABLE public.mon_checks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_checks_admin_all" ON public.mon_checks FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.mon_check_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  check_id uuid NOT NULL REFERENCES public.mon_checks(id) ON DELETE CASCADE,
  status text NOT NULL,
  latency_ms integer,
  error text,
  details jsonb NOT NULL DEFAULT '{}',
  ran_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mon_check_runs_check_time_idx ON public.mon_check_runs (check_id, ran_at DESC);
GRANT SELECT ON public.mon_check_runs TO authenticated;
GRANT ALL ON public.mon_check_runs TO service_role;
ALTER TABLE public.mon_check_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_check_runs_admin_read" ON public.mon_check_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ METRIC ROLLUPS ============
CREATE TABLE public.mon_metric_rollups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug text NOT NULL,
  environment text NOT NULL DEFAULT 'production',
  route text,
  bucket_start timestamptz NOT NULL,
  granularity text NOT NULL DEFAULT 'minute',
  request_count bigint NOT NULL DEFAULT 0,
  error_count bigint NOT NULL DEFAULT 0,
  client_error_count bigint NOT NULL DEFAULT 0,
  duration_sum_ms double precision NOT NULL DEFAULT 0,
  duration_max_ms double precision NOT NULL DEFAULT 0,
  p50_ms double precision,
  p75_ms double precision,
  p90_ms double precision,
  p95_ms double precision,
  p99_ms double precision,
  p999_ms double precision,
  saturation_pct double precision,
  utilization_pct double precision,
  active_requests integer,
  extra jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_slug, environment, route, bucket_start, granularity)
);
CREATE INDEX mon_metric_rollups_bucket_idx ON public.mon_metric_rollups (bucket_start DESC);
CREATE INDEX mon_metric_rollups_service_idx ON public.mon_metric_rollups (service_slug, granularity, bucket_start DESC);
GRANT SELECT ON public.mon_metric_rollups TO authenticated;
GRANT ALL ON public.mon_metric_rollups TO service_role;
ALTER TABLE public.mon_metric_rollups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_metric_rollups_admin_read" ON public.mon_metric_rollups FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ DEPLOYMENTS ============
CREATE TABLE public.mon_deployments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_ref text NOT NULL,
  service_slug text NOT NULL,
  environment text NOT NULL DEFAULT 'production',
  version text,
  commit_sha text,
  released_by uuid,
  status text NOT NULL DEFAULT 'in_progress',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  notes text,
  error_rate_before double precision,
  error_rate_after double precision,
  p95_before_ms double precision,
  p95_after_ms double precision,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (deployment_ref, service_slug)
);
CREATE INDEX mon_deployments_started_idx ON public.mon_deployments (started_at DESC);
GRANT SELECT ON public.mon_deployments TO authenticated;
GRANT ALL ON public.mon_deployments TO service_role;
ALTER TABLE public.mon_deployments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_deployments_admin_read" ON public.mon_deployments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "mon_deployments_admin_write" ON public.mon_deployments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ CRON MONITORING ============
CREATE TABLE public.mon_cron_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  schedule text NOT NULL,
  expected_interval_seconds integer NOT NULL DEFAULT 300,
  grace_seconds integer NOT NULL DEFAULT 120,
  max_duration_seconds integer NOT NULL DEFAULT 300,
  owner_team text,
  service_slug text,
  environment text NOT NULL DEFAULT 'production',
  is_active boolean NOT NULL DEFAULT true,
  last_run_at timestamptz,
  last_success_at timestamptz,
  last_failure_at timestamptz,
  next_expected_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mon_cron_jobs TO authenticated;
GRANT ALL ON public.mon_cron_jobs TO service_role;
ALTER TABLE public.mon_cron_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_cron_jobs_admin_all" ON public.mon_cron_jobs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.mon_cron_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.mon_cron_jobs(id) ON DELETE CASCADE,
  execution_id text,
  status text NOT NULL DEFAULT 'running',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  duration_ms integer,
  retry_count integer NOT NULL DEFAULT 0,
  error text,
  anomalies text[] NOT NULL DEFAULT '{}',
  trace_id text,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mon_cron_runs_job_idx ON public.mon_cron_runs (job_id, started_at DESC);
GRANT SELECT ON public.mon_cron_runs TO authenticated;
GRANT ALL ON public.mon_cron_runs TO service_role;
ALTER TABLE public.mon_cron_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_cron_runs_admin_read" ON public.mon_cron_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ QUEUES / WORKERS ============
CREATE TABLE public.mon_queues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  service_slug text,
  environment text NOT NULL DEFAULT 'production',
  source_table text,
  depth integer NOT NULL DEFAULT 0,
  waiting_count integer NOT NULL DEFAULT 0,
  active_count integer NOT NULL DEFAULT 0,
  completed_count bigint NOT NULL DEFAULT 0,
  failed_count bigint NOT NULL DEFAULT 0,
  retry_count bigint NOT NULL DEFAULT 0,
  dead_letter_count integer NOT NULL DEFAULT 0,
  stalled_count integer NOT NULL DEFAULT 0,
  worker_count integer NOT NULL DEFAULT 0,
  oldest_waiting_seconds integer,
  processing_latency_ms integer,
  throughput_per_min double precision,
  congested boolean NOT NULL DEFAULT false,
  depth_warn_threshold integer NOT NULL DEFAULT 500,
  depth_critical_threshold integer NOT NULL DEFAULT 2000,
  sampled_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mon_queues TO authenticated;
GRANT ALL ON public.mon_queues TO service_role;
ALTER TABLE public.mon_queues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_queues_admin_all" ON public.mon_queues FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.mon_workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_key text NOT NULL UNIQUE,
  name text NOT NULL,
  queue_slug text,
  service_slug text,
  environment text NOT NULL DEFAULT 'production',
  status text NOT NULL DEFAULT 'unknown',
  jobs_processed bigint NOT NULL DEFAULT 0,
  jobs_failed bigint NOT NULL DEFAULT 0,
  avg_job_duration_ms integer,
  max_job_duration_ms integer,
  utilization_pct double precision,
  memory_mb double precision,
  cpu_pct double precision,
  restart_count integer NOT NULL DEFAULT 0,
  last_heartbeat_at timestamptz,
  anomalies text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mon_workers TO authenticated;
GRANT ALL ON public.mon_workers TO service_role;
ALTER TABLE public.mon_workers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_workers_admin_read" ON public.mon_workers FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ EXTERNAL DEPENDENCIES ============
CREATE TABLE public.mon_dependencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'external_api',
  provider text,
  status_page_url text,
  probe_url text,
  is_critical boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'unknown',
  availability_pct double precision,
  latency_ms integer,
  error_rate double precision,
  rate_limit_remaining integer,
  rate_limited boolean NOT NULL DEFAULT false,
  last_checked_at timestamptz,
  last_error text,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mon_dependencies TO authenticated;
GRANT ALL ON public.mon_dependencies TO service_role;
ALTER TABLE public.mon_dependencies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_dependencies_admin_all" ON public.mon_dependencies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ SAMPLING POLICIES ============
CREATE TABLE public.mon_sampling_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_slug text,
  environment text NOT NULL DEFAULT 'production',
  head_sample_rate double precision NOT NULL DEFAULT 0.1,
  error_sample_rate double precision NOT NULL DEFAULT 1.0,
  slow_sample_rate double precision NOT NULL DEFAULT 1.0,
  slow_threshold_ms integer NOT NULL DEFAULT 1000,
  log_min_severity text NOT NULL DEFAULT 'INFO',
  metrics_enabled boolean NOT NULL DEFAULT true,
  traces_enabled boolean NOT NULL DEFAULT true,
  retention_days integer NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (service_slug, environment)
);
GRANT SELECT ON public.mon_sampling_policies TO anon;
GRANT SELECT ON public.mon_sampling_policies TO authenticated;
GRANT ALL ON public.mon_sampling_policies TO service_role;
ALTER TABLE public.mon_sampling_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_sampling_read_all" ON public.mon_sampling_policies FOR SELECT USING (is_active);
CREATE POLICY "mon_sampling_admin_write" ON public.mon_sampling_policies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ TELEMETRY VOLUME (cost observability) ============
CREATE TABLE public.mon_telemetry_volume (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  signal text NOT NULL,
  service_slug text,
  environment text NOT NULL DEFAULT 'production',
  event_count bigint NOT NULL DEFAULT 0,
  bytes bigint NOT NULL DEFAULT 0,
  dropped_count bigint NOT NULL DEFAULT 0,
  sampled_out_count bigint NOT NULL DEFAULT 0,
  query_count bigint NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(12,4) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (day, signal, service_slug, environment)
);
GRANT SELECT ON public.mon_telemetry_volume TO authenticated;
GRANT ALL ON public.mon_telemetry_volume TO service_role;
ALTER TABLE public.mon_telemetry_volume ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mon_telemetry_volume_admin_read" ON public.mon_telemetry_volume FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- ============ TIMESTAMP TRIGGERS ============
CREATE TRIGGER mon_services_touch BEFORE UPDATE ON public.mon_services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_service_health_touch BEFORE UPDATE ON public.mon_service_health
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_checks_touch BEFORE UPDATE ON public.mon_checks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_metric_rollups_touch BEFORE UPDATE ON public.mon_metric_rollups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_deployments_touch BEFORE UPDATE ON public.mon_deployments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_cron_jobs_touch BEFORE UPDATE ON public.mon_cron_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_queues_touch BEFORE UPDATE ON public.mon_queues
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_workers_touch BEFORE UPDATE ON public.mon_workers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_dependencies_touch BEFORE UPDATE ON public.mon_dependencies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_sampling_policies_touch BEFORE UPDATE ON public.mon_sampling_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER mon_telemetry_volume_touch BEFORE UPDATE ON public.mon_telemetry_volume
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
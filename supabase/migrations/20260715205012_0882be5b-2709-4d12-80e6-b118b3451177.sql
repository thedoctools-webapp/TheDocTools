
-- =========================================================================
-- Wave 1 | Tool Execution Engine | domain model + database foundation
-- =========================================================================

-- Enums --------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.execution_status AS ENUM (
    'queued','validating','running','succeeded',
    'failed','canceled','timed_out','dead_lettered'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.execution_priority AS ENUM (
    'realtime','high','normal','low','batch'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.execution_artifact_kind AS ENUM (
    'input','output','intermediate','log'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Shared updated_at trigger (idempotent) -----------------------------------
CREATE OR REPLACE FUNCTION public.execution_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- 1. tool_executions -------------------------------------------------------
CREATE TABLE public.tool_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  tool_id UUID,
  tool_slug TEXT NOT NULL,
  tool_version TEXT,
  status public.execution_status NOT NULL DEFAULT 'queued',
  priority public.execution_priority NOT NULL DEFAULT 'normal',
  params JSONB NOT NULL DEFAULT '{}'::jsonb,
  input_ref TEXT,
  result_ref TEXT,
  error JSONB,
  idempotency_key TEXT,
  correlation_id UUID NOT NULL DEFAULT gen_random_uuid(),
  parent_execution_id UUID REFERENCES public.tool_executions(id) ON DELETE SET NULL,
  attempt INT NOT NULL DEFAULT 1,
  max_attempts INT NOT NULL DEFAULT 3,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  duration_ms INT,
  ttl_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX tool_executions_idem_uniq
  ON public.tool_executions (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
CREATE INDEX tool_executions_status_idx      ON public.tool_executions (status, queued_at);
CREATE INDEX tool_executions_tenant_idx      ON public.tool_executions (tenant_id, queued_at DESC);
CREATE INDEX tool_executions_user_idx        ON public.tool_executions (user_id, queued_at DESC);
CREATE INDEX tool_executions_tool_idx        ON public.tool_executions (tool_slug, queued_at DESC);
CREATE INDEX tool_executions_correlation_idx ON public.tool_executions (correlation_id);

GRANT SELECT, INSERT, UPDATE ON public.tool_executions TO authenticated;
GRANT ALL ON public.tool_executions TO service_role;
ALTER TABLE public.tool_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "exec_owner_select" ON public.tool_executions
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "exec_owner_insert" ON public.tool_executions
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "exec_owner_update" ON public.tool_executions
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "exec_admin_all" ON public.tool_executions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER tool_executions_touch
  BEFORE UPDATE ON public.tool_executions
  FOR EACH ROW EXECUTE FUNCTION public.execution_touch_updated_at();

-- 2. execution_stages ------------------------------------------------------
CREATE TABLE public.execution_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES public.tool_executions(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  status public.execution_status NOT NULL DEFAULT 'running',
  pct INT NOT NULL DEFAULT 0 CHECK (pct BETWEEN 0 AND 100),
  message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_stages_exec_idx ON public.execution_stages (execution_id, started_at);

GRANT SELECT, INSERT, UPDATE ON public.execution_stages TO authenticated;
GRANT ALL ON public.execution_stages TO service_role;
ALTER TABLE public.execution_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stages_owner_select" ON public.execution_stages
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tool_executions e
                 WHERE e.id = execution_id AND e.user_id = auth.uid()));
CREATE POLICY "stages_admin_all" ON public.execution_stages
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. execution_artifacts ---------------------------------------------------
CREATE TABLE public.execution_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES public.tool_executions(id) ON DELETE CASCADE,
  kind public.execution_artifact_kind NOT NULL,
  storage_bucket TEXT,
  storage_key TEXT NOT NULL,
  mime TEXT,
  bytes BIGINT,
  checksum TEXT,
  encryption TEXT,
  expires_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_artifacts_exec_idx ON public.execution_artifacts (execution_id, kind);
CREATE INDEX execution_artifacts_ttl_idx  ON public.execution_artifacts (expires_at) WHERE expires_at IS NOT NULL;

GRANT SELECT, INSERT ON public.execution_artifacts TO authenticated;
GRANT ALL ON public.execution_artifacts TO service_role;
ALTER TABLE public.execution_artifacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "artifacts_owner_select" ON public.execution_artifacts
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tool_executions e
                 WHERE e.id = execution_id AND e.user_id = auth.uid()));
CREATE POLICY "artifacts_owner_insert" ON public.execution_artifacts
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.tool_executions e
                      WHERE e.id = execution_id AND e.user_id = auth.uid()));
CREATE POLICY "artifacts_admin_all" ON public.execution_artifacts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. execution_events ------------------------------------------------------
CREATE TABLE public.execution_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES public.tool_executions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  correlation_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_events_exec_idx ON public.execution_events (execution_id, created_at);
CREATE INDEX execution_events_type_idx ON public.execution_events (event_type, created_at DESC);

GRANT SELECT ON public.execution_events TO authenticated;
GRANT ALL ON public.execution_events TO service_role;
ALTER TABLE public.execution_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "events_owner_select" ON public.execution_events
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tool_executions e
                 WHERE e.id = execution_id AND e.user_id = auth.uid()));
CREATE POLICY "events_admin_all" ON public.execution_events
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 5. execution_retries -----------------------------------------------------
CREATE TABLE public.execution_retries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES public.tool_executions(id) ON DELETE CASCADE,
  attempt INT NOT NULL,
  reason TEXT,
  error JSONB,
  backoff_ms INT,
  scheduled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_retries_exec_idx ON public.execution_retries (execution_id, attempt);

GRANT SELECT ON public.execution_retries TO authenticated;
GRANT ALL ON public.execution_retries TO service_role;
ALTER TABLE public.execution_retries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "retries_owner_select" ON public.execution_retries
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.tool_executions e
                 WHERE e.id = execution_id AND e.user_id = auth.uid()));
CREATE POLICY "retries_admin_all" ON public.execution_retries
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 6. execution_quota_usage -------------------------------------------------
CREATE TABLE public.execution_quota_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,
  user_id UUID,
  tool_slug TEXT,
  period_day DATE NOT NULL,
  period_month DATE NOT NULL,
  executions_count INT NOT NULL DEFAULT 0,
  bytes_processed BIGINT NOT NULL DEFAULT 0,
  ms_processed BIGINT NOT NULL DEFAULT 0,
  ai_credits_used BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id, tool_slug, period_day)
);
CREATE INDEX exec_quota_month_idx ON public.execution_quota_usage (tenant_id, period_month);

GRANT ALL ON public.execution_quota_usage TO service_role;
ALTER TABLE public.execution_quota_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "quota_admin_all" ON public.execution_quota_usage
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 7. execution_rate_limits -------------------------------------------------
CREATE TABLE public.execution_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  tokens NUMERIC NOT NULL DEFAULT 0,
  capacity NUMERIC NOT NULL,
  refill_per_sec NUMERIC NOT NULL,
  last_refill_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.execution_rate_limits TO service_role;
ALTER TABLE public.execution_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ratelimit_admin_all" ON public.execution_rate_limits
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 8. execution_jobs (internal queue) --------------------------------------
CREATE TABLE public.execution_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id UUID NOT NULL REFERENCES public.tool_executions(id) ON DELETE CASCADE,
  queue TEXT NOT NULL DEFAULT 'default',
  priority public.execution_priority NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'pending', -- pending | claimed | done | failed | dead
  available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  claimed_by TEXT,
  claimed_at TIMESTAMPTZ,
  attempt INT NOT NULL DEFAULT 0,
  last_error JSONB,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_jobs_claim_idx
  ON public.execution_jobs (queue, priority, available_at)
  WHERE status = 'pending';
CREATE INDEX execution_jobs_exec_idx ON public.execution_jobs (execution_id);

GRANT ALL ON public.execution_jobs TO service_role;
ALTER TABLE public.execution_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "jobs_admin_all" ON public.execution_jobs
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER execution_jobs_touch
  BEFORE UPDATE ON public.execution_jobs
  FOR EACH ROW EXECUTE FUNCTION public.execution_touch_updated_at();

-- 9. execution_result_cache -----------------------------------------------
CREATE TABLE public.execution_result_cache (
  cache_key TEXT PRIMARY KEY,
  tool_slug TEXT NOT NULL,
  tool_version TEXT,
  input_hash TEXT NOT NULL,
  params_hash TEXT NOT NULL,
  tenant_id UUID,
  result_ref TEXT NOT NULL,
  result JSONB,
  hits INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX execution_result_cache_tool_idx ON public.execution_result_cache (tool_slug, tool_version);
CREATE INDEX execution_result_cache_ttl_idx  ON public.execution_result_cache (expires_at) WHERE expires_at IS NOT NULL;

GRANT ALL ON public.execution_result_cache TO service_role;
ALTER TABLE public.execution_result_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cache_admin_all" ON public.execution_result_cache
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER execution_result_cache_touch
  BEFORE UPDATE ON public.execution_result_cache
  FOR EACH ROW EXECUTE FUNCTION public.execution_touch_updated_at();

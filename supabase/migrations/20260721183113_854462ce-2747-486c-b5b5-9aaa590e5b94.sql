
-- =========================
-- AI Workflow Engine | Phase 1
-- =========================

-- Definitions
CREATE TABLE public.ai_workflow_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  version INT NOT NULL DEFAULT 1,
  tenant_id UUID NULL,
  name TEXT NOT NULL,
  description TEXT,
  graph JSONB NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  triggers JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (slug, version)
);
CREATE INDEX ai_wf_def_slug_active_idx ON public.ai_workflow_definitions(slug) WHERE active;
CREATE INDEX ai_wf_def_tenant_idx ON public.ai_workflow_definitions(tenant_id);

GRANT SELECT ON public.ai_workflow_definitions TO authenticated;
GRANT ALL ON public.ai_workflow_definitions TO service_role;
ALTER TABLE public.ai_workflow_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read active defs" ON public.ai_workflow_definitions
  FOR SELECT TO authenticated USING (active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admins manage defs" ON public.ai_workflow_definitions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Runs
CREATE TABLE public.ai_workflow_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  definition_id UUID NOT NULL REFERENCES public.ai_workflow_definitions(id) ON DELETE CASCADE,
  tenant_id UUID NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  parent_run_id UUID REFERENCES public.ai_workflow_runs(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','waiting','succeeded','failed','canceled','timed_out','dead_lettered')),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB,
  error JSONB,
  checkpoint JSONB NOT NULL DEFAULT '{}'::jsonb,
  correlation_id TEXT,
  idempotency_key TEXT,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_wf_runs_def_idx ON public.ai_workflow_runs(definition_id);
CREATE INDEX ai_wf_runs_user_idx ON public.ai_workflow_runs(user_id);
CREATE INDEX ai_wf_runs_status_idx ON public.ai_workflow_runs(status);
CREATE UNIQUE INDEX ai_wf_runs_idem_idx
  ON public.ai_workflow_runs(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

GRANT SELECT ON public.ai_workflow_runs TO authenticated;
GRANT ALL ON public.ai_workflow_runs TO service_role;
ALTER TABLE public.ai_workflow_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own runs" ON public.ai_workflow_runs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- Steps
CREATE TABLE public.ai_workflow_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.ai_workflow_runs(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL,
  type TEXT NOT NULL
    CHECK (type IN ('llm','tool','http','branch','parallel','human','sub_workflow','delay','memory','chain')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','succeeded','failed','skipped','waiting')),
  attempt INT NOT NULL DEFAULT 0,
  input JSONB,
  output JSONB,
  error JSONB,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_wf_steps_run_idx ON public.ai_workflow_steps(run_id);
CREATE INDEX ai_wf_steps_status_idx ON public.ai_workflow_steps(status);

GRANT SELECT ON public.ai_workflow_steps TO authenticated;
GRANT ALL ON public.ai_workflow_steps TO service_role;
ALTER TABLE public.ai_workflow_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own steps" ON public.ai_workflow_steps
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.ai_workflow_runs r
            WHERE r.id = run_id
              AND (r.user_id = auth.uid() OR public.has_role(auth.uid(),'admin')))
  );

-- Queue (worker-only)
CREATE TABLE public.ai_workflow_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.ai_workflow_runs(id) ON DELETE CASCADE,
  step_id UUID NOT NULL REFERENCES public.ai_workflow_steps(id) ON DELETE CASCADE,
  priority INT NOT NULL DEFAULT 100,
  available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  lease_expires_at TIMESTAMPTZ,
  worker_id TEXT,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','leased','done','failed','dead_lettered')),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_wf_queue_ready_idx
  ON public.ai_workflow_queue(status, priority, available_at)
  WHERE status = 'pending';

GRANT ALL ON public.ai_workflow_queue TO service_role;
ALTER TABLE public.ai_workflow_queue ENABLE ROW LEVEL SECURITY;
-- No policies for authenticated: queue is service-role only.

-- Events (outbox / audit)
CREATE TABLE public.ai_workflow_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.ai_workflow_runs(id) ON DELETE CASCADE,
  step_id UUID REFERENCES public.ai_workflow_steps(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_wf_events_run_idx ON public.ai_workflow_events(run_id, created_at);

GRANT SELECT ON public.ai_workflow_events TO authenticated;
GRANT ALL ON public.ai_workflow_events TO service_role;
ALTER TABLE public.ai_workflow_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own events" ON public.ai_workflow_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.ai_workflow_runs r
            WHERE r.id = run_id
              AND (r.user_id = auth.uid() OR public.has_role(auth.uid(),'admin')))
  );

-- Memory store
CREATE TABLE public.ai_memory_store (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL CHECK (scope IN ('session','user','org','workflow','global','agent','tool')),
  scope_key TEXT NOT NULL,
  key TEXT NOT NULL,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scope, scope_key, key)
);
CREATE INDEX ai_memory_scope_idx ON public.ai_memory_store(scope, scope_key);
CREATE INDEX ai_memory_user_idx ON public.ai_memory_store(user_id);
CREATE INDEX ai_memory_expiry_idx ON public.ai_memory_store(expires_at) WHERE expires_at IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_memory_store TO authenticated;
GRANT ALL ON public.ai_memory_store TO service_role;
ALTER TABLE public.ai_memory_store ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users manage own memory" ON public.ai_memory_store
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    OR (scope = 'global' AND public.has_role(auth.uid(),'admin'))
    OR public.has_role(auth.uid(),'admin')
  )
  WITH CHECK (
    user_id = auth.uid()
    OR public.has_role(auth.uid(),'admin')
  );

-- updated_at triggers
CREATE TRIGGER trg_ai_wf_def_updated
  BEFORE UPDATE ON public.ai_workflow_definitions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_ai_wf_runs_updated
  BEFORE UPDATE ON public.ai_workflow_runs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_ai_memory_updated
  BEFORE UPDATE ON public.ai_memory_store
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Worker claim RPC | SKIP LOCKED lease
CREATE OR REPLACE FUNCTION public.claim_ai_workflow_jobs(_worker_id TEXT, _limit INT DEFAULT 5, _lease_seconds INT DEFAULT 60)
RETURNS SETOF public.ai_workflow_queue
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT id FROM public.ai_workflow_queue
    WHERE status = 'pending' AND available_at <= now()
    ORDER BY priority ASC, available_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT _limit
  )
  UPDATE public.ai_workflow_queue q
     SET status = 'leased',
         worker_id = _worker_id,
         lease_expires_at = now() + make_interval(secs => _lease_seconds),
         attempts = q.attempts + 1
    FROM claimed
   WHERE q.id = claimed.id
  RETURNING q.*;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_ai_workflow_jobs(TEXT,INT,INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_ai_workflow_jobs(TEXT,INT,INT) TO service_role;

-- Expired lease recovery helper
CREATE OR REPLACE FUNCTION public.recover_ai_workflow_leases()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n INT;
BEGIN
  UPDATE public.ai_workflow_queue
     SET status = 'pending', worker_id = NULL, lease_expires_at = NULL
   WHERE status = 'leased' AND lease_expires_at < now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.recover_ai_workflow_leases() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recover_ai_workflow_leases() TO service_role;

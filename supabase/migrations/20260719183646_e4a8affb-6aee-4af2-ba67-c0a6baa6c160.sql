-- Wave L: agent approvals + schedules

-- 1) Approval-gated tools per agent
ALTER TABLE public.ai_agents
  ADD COLUMN IF NOT EXISTS approval_required_tools text[] NOT NULL DEFAULT '{}';

-- 2) Pending human-in-the-loop tool approvals
CREATE TABLE IF NOT EXISTS public.ai_agent_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.ai_agent_runs(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES public.ai_agents(id) ON DELETE CASCADE,
  tool_name text NOT NULL,
  tool_input jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired')),
  requested_by uuid,
  decided_by uuid,
  decided_at timestamptz,
  decision_notes text,
  tenant_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_agent_approvals TO authenticated;
GRANT ALL ON public.ai_agent_approvals TO service_role;

ALTER TABLE public.ai_agent_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "approvals_admin_all" ON public.ai_agent_approvals
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR requested_by = auth.uid())
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR requested_by = auth.uid());

CREATE INDEX IF NOT EXISTS idx_ai_agent_approvals_run ON public.ai_agent_approvals(run_id);
CREATE INDEX IF NOT EXISTS idx_ai_agent_approvals_status ON public.ai_agent_approvals(status, created_at DESC);

CREATE OR REPLACE FUNCTION public.tg_touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

DROP TRIGGER IF EXISTS trg_ai_agent_approvals_updated ON public.ai_agent_approvals;
CREATE TRIGGER trg_ai_agent_approvals_updated
  BEFORE UPDATE ON public.ai_agent_approvals
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

-- 3) Cron-triggered agent schedules
CREATE TABLE IF NOT EXISTS public.ai_agent_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_slug text NOT NULL,
  name text NOT NULL,
  cron_expression text NOT NULL,
  input_template text NOT NULL,
  tenant_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  next_run_at timestamptz NOT NULL DEFAULT now(),
  last_run_at timestamptz,
  last_run_id uuid,
  last_status text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_agent_schedules TO authenticated;
GRANT ALL ON public.ai_agent_schedules TO service_role;

ALTER TABLE public.ai_agent_schedules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "schedules_admin_all" ON public.ai_agent_schedules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

CREATE INDEX IF NOT EXISTS idx_ai_agent_schedules_due
  ON public.ai_agent_schedules(next_run_at) WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_ai_agent_schedules_updated ON public.ai_agent_schedules;
CREATE TRIGGER trg_ai_agent_schedules_updated
  BEFORE UPDATE ON public.ai_agent_schedules
  FOR EACH ROW EXECUTE FUNCTION public.tg_touch_updated_at();

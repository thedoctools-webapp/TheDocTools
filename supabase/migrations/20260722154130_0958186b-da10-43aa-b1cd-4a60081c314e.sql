
-- Triggers: event-based workflow starts
CREATE TABLE public.ai_workflow_triggers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES public.ai_workflow_definitions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  filter JSONB NOT NULL DEFAULT '{}'::jsonb,
  input_template JSONB NOT NULL DEFAULT '{}'::jsonb,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_workflow_triggers_event_idx ON public.ai_workflow_triggers (event_type) WHERE enabled;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_workflow_triggers TO authenticated;
GRANT ALL ON public.ai_workflow_triggers TO service_role;
ALTER TABLE public.ai_workflow_triggers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage triggers" ON public.ai_workflow_triggers
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Approvals: HITL pauses
CREATE TABLE public.ai_workflow_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.ai_workflow_runs(id) ON DELETE CASCADE,
  step_id UUID REFERENCES public.ai_workflow_steps(id) ON DELETE CASCADE,
  node_key TEXT NOT NULL,
  approver_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approver_role TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  decision JSONB,
  reason TEXT,
  decided_at TIMESTAMPTZ,
  decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_workflow_approvals_run_idx ON public.ai_workflow_approvals (run_id);
CREATE INDEX ai_workflow_approvals_approver_idx ON public.ai_workflow_approvals (approver_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_workflow_approvals TO authenticated;
GRANT ALL ON public.ai_workflow_approvals TO service_role;
ALTER TABLE public.ai_workflow_approvals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins view all approvals" ON public.ai_workflow_approvals
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "approvers view own approvals" ON public.ai_workflow_approvals
  FOR SELECT TO authenticated
  USING (approver_id = auth.uid());
CREATE POLICY "approvers decide own approvals" ON public.ai_workflow_approvals
  FOR UPDATE TO authenticated
  USING (approver_id = auth.uid() AND status = 'pending')
  WITH CHECK (approver_id = auth.uid());

-- updated_at trigger
CREATE TRIGGER ai_workflow_triggers_updated
  BEFORE UPDATE ON public.ai_workflow_triggers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER ai_workflow_approvals_updated
  BEFORE UPDATE ON public.ai_workflow_approvals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

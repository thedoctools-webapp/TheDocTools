
-- ============ ai_agents ============
CREATE TABLE public.ai_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  system_prompt TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT 'google/gemini-2.5-flash',
  temperature NUMERIC NOT NULL DEFAULT 0.2,
  max_steps INTEGER NOT NULL DEFAULT 12,
  allowed_tools TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  tenant_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ai_agents TO authenticated;
GRANT ALL ON public.ai_agents TO service_role;
ALTER TABLE public.ai_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage agents" ON public.ai_agents
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users read active agents" ON public.ai_agents
  FOR SELECT TO authenticated
  USING (is_active = true);

CREATE TRIGGER trg_ai_agents_updated
  BEFORE UPDATE ON public.ai_agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_ai_agents_tenant ON public.ai_agents(tenant_id) WHERE tenant_id IS NOT NULL;
CREATE INDEX idx_ai_agents_active ON public.ai_agents(is_active) WHERE is_active = true;

-- ============ ai_agent_runs ============
CREATE TABLE public.ai_agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.ai_agents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed','cancelled')),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,
  output JSONB,
  final_text TEXT,
  steps_used INTEGER NOT NULL DEFAULT 0,
  tokens_in INTEGER,
  tokens_out INTEGER,
  cost_credits NUMERIC,
  duration_ms INTEGER,
  error TEXT,
  trace_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ai_agent_runs TO authenticated;
GRANT ALL ON public.ai_agent_runs TO service_role;
ALTER TABLE public.ai_agent_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own agent runs" ON public.ai_agent_runs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users insert own agent runs" ON public.ai_agent_runs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE TRIGGER trg_ai_agent_runs_updated
  BEFORE UPDATE ON public.ai_agent_runs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_ai_agent_runs_user ON public.ai_agent_runs(user_id, created_at DESC);
CREATE INDEX idx_ai_agent_runs_agent ON public.ai_agent_runs(agent_id, created_at DESC);

-- ============ ai_agent_steps ============
CREATE TABLE public.ai_agent_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.ai_agent_runs(id) ON DELETE CASCADE,
  step_number INTEGER NOT NULL,
  step_type TEXT NOT NULL CHECK (step_type IN ('text','tool_call','tool_result','error')),
  tool_name TEXT,
  input JSONB,
  output JSONB,
  tokens_in INTEGER,
  tokens_out INTEGER,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ai_agent_steps TO authenticated;
GRANT ALL ON public.ai_agent_steps TO service_role;
ALTER TABLE public.ai_agent_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view steps of own runs" ON public.ai_agent_steps
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ai_agent_runs r
      WHERE r.id = ai_agent_steps.run_id
        AND (r.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE INDEX idx_ai_agent_steps_run ON public.ai_agent_steps(run_id, step_number);

-- Seed one general-purpose agent so the UI has something to run out-of-the-box.
INSERT INTO public.ai_agents (slug, name, description, system_prompt, allowed_tools, max_steps)
VALUES (
  'general-assistant',
  'General Assistant',
  'A general-purpose reasoning agent with knowledge search and web fetch.',
  'You are TheDocTools assistant. Use the available tools when they help. Always cite sources returned by knowledge_search when you use them. Be concise and factual.',
  ARRAY['knowledge_search','http_fetch']::text[],
  10
)
ON CONFLICT (slug) DO NOTHING;

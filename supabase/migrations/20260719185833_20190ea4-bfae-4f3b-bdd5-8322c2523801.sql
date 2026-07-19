-- Agent long-term memory
CREATE TABLE IF NOT EXISTS public.ai_agent_memory (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID NOT NULL REFERENCES public.ai_agents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  memory_key TEXT NOT NULL,
  memory_value TEXT NOT NULL,
  importance SMALLINT NOT NULL DEFAULT 1,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agent_id, user_id, memory_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_agent_memory TO authenticated;
GRANT ALL ON public.ai_agent_memory TO service_role;

ALTER TABLE public.ai_agent_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own agent memory"
  ON public.ai_agent_memory
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE INDEX IF NOT EXISTS ai_agent_memory_lookup_idx
  ON public.ai_agent_memory (agent_id, user_id, importance DESC, last_accessed_at DESC);

CREATE TRIGGER trg_ai_agent_memory_updated_at
  BEFORE UPDATE ON public.ai_agent_memory
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Error grouping (Sentry-style rollup)
CREATE TABLE IF NOT EXISTS public.error_groups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  fingerprint TEXT NOT NULL UNIQUE,
  service TEXT,
  message TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'error',
  event_count BIGINT NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  sample JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.error_groups TO authenticated;
GRANT ALL ON public.error_groups TO service_role;

ALTER TABLE public.error_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read error groups"
  ON public.error_groups
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can resolve error groups"
  ON public.error_groups
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS error_groups_last_seen_idx
  ON public.error_groups (last_seen_at DESC);
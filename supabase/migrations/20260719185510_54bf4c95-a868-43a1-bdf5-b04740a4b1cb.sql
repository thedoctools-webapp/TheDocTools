CREATE TABLE IF NOT EXISTS public.ai_agent_digest_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID NOT NULL,
  digest_day DATE NOT NULL,
  total_runs INTEGER NOT NULL DEFAULT 0,
  failed_runs INTEGER NOT NULL DEFAULT 0,
  tokens BIGINT NOT NULL DEFAULT 0,
  credits NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, digest_day)
);

GRANT SELECT ON public.ai_agent_digest_log TO authenticated;
GRANT ALL ON public.ai_agent_digest_log TO service_role;

ALTER TABLE public.ai_agent_digest_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their digest history"
  ON public.ai_agent_digest_log
  FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS ai_agent_digest_log_owner_day_idx
  ON public.ai_agent_digest_log (owner_id, digest_day DESC);
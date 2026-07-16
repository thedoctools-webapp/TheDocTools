
INSERT INTO public.feature_flags (slug, description, is_enabled, rollout_percentage, rollout_strategy, audience)
VALUES
  ('execution_engine.enabled', 'Master gate for the Execution Engine', true, 100, '{"type":"percentage"}'::jsonb, '{"all":true}'::jsonb),
  ('execution_engine.tool.ai-summarize', 'Route ai-summarize through the Execution Engine', true, 10, '{"type":"percentage"}'::jsonb, '{"all":true}'::jsonb)
ON CONFLICT (slug) DO UPDATE
SET is_enabled = EXCLUDED.is_enabled,
    rollout_percentage = EXCLUDED.rollout_percentage,
    rollout_strategy = EXCLUDED.rollout_strategy,
    updated_at = now();

-- Rollback audit log
CREATE TABLE IF NOT EXISTS public.execution_rollout_rollbacks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flag_slug text NOT NULL,
  previous_percentage integer NOT NULL,
  new_percentage integer NOT NULL,
  reason text NOT NULL,
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.execution_rollout_rollbacks TO authenticated;
GRANT ALL ON public.execution_rollout_rollbacks TO service_role;

ALTER TABLE public.execution_rollout_rollbacks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read rollout rollbacks"
ON public.execution_rollout_rollbacks
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Service role writes rollout rollbacks"
ON public.execution_rollout_rollbacks
FOR ALL
TO service_role
USING (true) WITH CHECK (true);

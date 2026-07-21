
-- Experiments
CREATE TABLE public.experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','running','paused','ended')),
  variants JSONB NOT NULL DEFAULT '[{"key":"control","weight":50},{"key":"treatment","weight":50}]'::jsonb,
  traffic_allocation NUMERIC NOT NULL DEFAULT 1.0 CHECK (traffic_allocation BETWEEN 0 AND 1),
  primary_metric TEXT NOT NULL DEFAULT 'conversion',
  secondary_metrics TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  winner_variant TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.experiments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.experiments TO authenticated;
GRANT ALL ON public.experiments TO service_role;
ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read running experiments"
  ON public.experiments FOR SELECT
  USING (status IN ('running','paused') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage experiments"
  ON public.experiments FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_experiments_status ON public.experiments(status);

CREATE TRIGGER trg_experiments_updated_at
  BEFORE UPDATE ON public.experiments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Assignments (sticky variant per session)
CREATE TABLE public.experiment_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_id UUID NOT NULL REFERENCES public.experiments(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  variant TEXT NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (experiment_id, session_id)
);
GRANT SELECT, INSERT ON public.experiment_assignments TO anon, authenticated;
GRANT ALL ON public.experiment_assignments TO service_role;
ALTER TABLE public.experiment_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can record own assignment"
  ON public.experiment_assignments FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins read all assignments"
  ON public.experiment_assignments FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users read own assignments"
  ON public.experiment_assignments FOR SELECT
  USING (auth.uid() IS NOT NULL AND user_id = auth.uid());

CREATE INDEX idx_exp_assignments_exp ON public.experiment_assignments(experiment_id, variant);
CREATE INDEX idx_exp_assignments_session ON public.experiment_assignments(session_id);

ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS session_hash text,
  ADD COLUMN IF NOT EXISTS ip_hash text,
  ADD COLUMN IF NOT EXISTS user_agent_hash text,
  ADD COLUMN IF NOT EXISTS occurred_at timestamptz;

UPDATE public.events SET occurred_at = created_at WHERE occurred_at IS NULL;
ALTER TABLE public.events ALTER COLUMN occurred_at SET DEFAULT now();
ALTER TABLE public.events ALTER COLUMN occurred_at SET NOT NULL;

ALTER TABLE public.page_views
  ADD COLUMN IF NOT EXISTS session_hash text,
  ADD COLUMN IF NOT EXISTS ip_hash text,
  ADD COLUMN IF NOT EXISTS occurred_at timestamptz;
UPDATE public.page_views SET occurred_at = created_at WHERE occurred_at IS NULL;
ALTER TABLE public.page_views ALTER COLUMN occurred_at SET DEFAULT now();
ALTER TABLE public.page_views ALTER COLUMN occurred_at SET NOT NULL;

CREATE TABLE public.analytics_rollup_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL,
  watermark_from timestamptz NOT NULL,
  watermark_to timestamptz NOT NULL,
  rows_processed bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'running',
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.analytics_rollup_jobs TO authenticated;
GRANT ALL ON public.analytics_rollup_jobs TO service_role;
ALTER TABLE public.analytics_rollup_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "analytics_rollup_jobs admin all" ON public.analytics_rollup_jobs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX analytics_rollup_jobs_name_started_idx ON public.analytics_rollup_jobs(job_name, started_at DESC);

CREATE TABLE public.analytics_retention_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  table_name text NOT NULL UNIQUE,
  retention_days int NOT NULL,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analytics_retention_policies TO authenticated;
GRANT ALL ON public.analytics_retention_policies TO service_role;
ALTER TABLE public.analytics_retention_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "analytics_retention_policies admin all" ON public.analytics_retention_policies FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_analytics_retention_updated_at BEFORE UPDATE ON public.analytics_retention_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS events_occurred_at_idx ON public.events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS page_views_occurred_at_idx ON public.page_views(occurred_at DESC);

-- Phase 12: Growth & Product Analytics
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id TEXT,
  tenant_id UUID,
  event_name TEXT NOT NULL,
  path TEXT,
  referrer TEXT,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  device TEXT,
  country TEXT,
  utm JSONB NOT NULL DEFAULT '{}'::jsonb,
  ts TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT INSERT, SELECT ON public.analytics_events TO authenticated;
GRANT INSERT ON public.analytics_events TO anon;
GRANT ALL ON public.analytics_events TO service_role;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "insert own events" ON public.analytics_events FOR INSERT TO authenticated, anon WITH CHECK (true);
CREATE POLICY "admins read events" ON public.analytics_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX IF NOT EXISTS idx_ae_ts ON public.analytics_events(ts DESC);
CREATE INDEX IF NOT EXISTS idx_ae_name_ts ON public.analytics_events(event_name, ts DESC);
CREATE INDEX IF NOT EXISTS idx_ae_user_ts ON public.analytics_events(user_id, ts DESC);

CREATE TABLE IF NOT EXISTS public.analytics_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day DATE NOT NULL,
  event_name TEXT NOT NULL,
  count BIGINT NOT NULL DEFAULT 0,
  unique_users BIGINT NOT NULL DEFAULT 0,
  unique_sessions BIGINT NOT NULL DEFAULT 0,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(day, event_name)
);
GRANT SELECT ON public.analytics_daily TO authenticated;
GRANT ALL ON public.analytics_daily TO service_role;
ALTER TABLE public.analytics_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read daily" ON public.analytics_daily FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.analytics_funnels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  steps JSONB NOT NULL,
  window_days INTEGER NOT NULL DEFAULT 7,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analytics_funnels TO authenticated;
GRANT ALL ON public.analytics_funnels TO service_role;
ALTER TABLE public.analytics_funnels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage funnels" ON public.analytics_funnels FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE IF NOT EXISTS public.analytics_cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_week DATE NOT NULL,
  week_offset INTEGER NOT NULL,
  users BIGINT NOT NULL DEFAULT 0,
  retained BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(cohort_week, week_offset)
);
GRANT SELECT ON public.analytics_cohorts TO authenticated;
GRANT ALL ON public.analytics_cohorts TO service_role;
ALTER TABLE public.analytics_cohorts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read cohorts" ON public.analytics_cohorts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_af_updated ON public.analytics_funnels;
CREATE TRIGGER trg_af_updated BEFORE UPDATE ON public.analytics_funnels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

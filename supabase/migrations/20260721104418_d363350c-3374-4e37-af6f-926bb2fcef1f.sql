
CREATE TABLE public.web_vitals_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric TEXT NOT NULL CHECK (metric IN ('LCP','CLS','INP','FID','TTFB','FCP')),
  value DOUBLE PRECISION NOT NULL,
  rating TEXT CHECK (rating IN ('good','needs-improvement','poor')),
  path TEXT NOT NULL,
  device TEXT,
  user_agent TEXT,
  session_id TEXT,
  tenant_id UUID,
  user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT INSERT ON public.web_vitals_events TO anon, authenticated;
GRANT SELECT ON public.web_vitals_events TO authenticated;
GRANT ALL ON public.web_vitals_events TO service_role;
ALTER TABLE public.web_vitals_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can insert web vitals"
  ON public.web_vitals_events FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admins can view web vitals events"
  ON public.web_vitals_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_web_vitals_events_created ON public.web_vitals_events (created_at DESC);
CREATE INDEX idx_web_vitals_events_path ON public.web_vitals_events (path, metric);

CREATE TABLE public.web_vitals_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL,
  path TEXT NOT NULL,
  metric TEXT NOT NULL,
  device TEXT,
  sample_count INTEGER NOT NULL DEFAULT 0,
  p50 DOUBLE PRECISION,
  p75 DOUBLE PRECISION,
  p95 DOUBLE PRECISION,
  good_pct DOUBLE PRECISION,
  poor_pct DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (date, path, metric, device)
);
GRANT SELECT ON public.web_vitals_daily TO authenticated;
GRANT ALL ON public.web_vitals_daily TO service_role;
ALTER TABLE public.web_vitals_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view web vitals rollups"
  ON public.web_vitals_daily FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_web_vitals_daily_date ON public.web_vitals_daily (date DESC);

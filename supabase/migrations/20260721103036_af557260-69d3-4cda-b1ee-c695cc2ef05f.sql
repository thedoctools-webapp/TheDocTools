
-- SLO definitions
CREATE TABLE public.slo_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service TEXT NOT NULL,
  name TEXT NOT NULL,
  objective NUMERIC NOT NULL,
  window_days INT NOT NULL DEFAULT 30,
  indicator TEXT NOT NULL DEFAULT 'availability',
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(service, name)
);
GRANT SELECT ON public.slo_definitions TO authenticated;
GRANT ALL ON public.slo_definitions TO service_role;
ALTER TABLE public.slo_definitions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "slo_def_read_all" ON public.slo_definitions FOR SELECT TO authenticated USING (true);
CREATE POLICY "slo_def_admin" ON public.slo_definitions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- SLO rolling measurements
CREATE TABLE public.slo_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slo_id UUID NOT NULL REFERENCES public.slo_definitions(id) ON DELETE CASCADE,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  good_events BIGINT NOT NULL DEFAULT 0,
  total_events BIGINT NOT NULL DEFAULT 0,
  attainment NUMERIC NOT NULL DEFAULT 100,
  error_budget_remaining NUMERIC NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.slo_measurements TO authenticated;
GRANT ALL ON public.slo_measurements TO service_role;
ALTER TABLE public.slo_measurements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "slo_meas_admin" ON public.slo_measurements FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_slo_measurements_slo_time ON public.slo_measurements(slo_id, measured_at DESC);

-- Incidents
CREATE TABLE public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('SEV1','SEV2','SEV3','SEV4')),
  status TEXT NOT NULL DEFAULT 'investigating' CHECK (status IN ('investigating','identified','monitoring','resolved')),
  affected_services TEXT[] NOT NULL DEFAULT '{}',
  commander_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_public BOOLEAN NOT NULL DEFAULT true,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.incidents TO anon, authenticated;
GRANT ALL ON public.incidents TO service_role;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "incidents_public_read" ON public.incidents FOR SELECT TO anon, authenticated USING (is_public = true);
CREATE POLICY "incidents_admin_all" ON public.incidents FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Incident updates (timeline entries)
CREATE TABLE public.incident_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  body TEXT NOT NULL,
  posted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.incident_updates TO anon, authenticated;
GRANT ALL ON public.incident_updates TO service_role;
ALTER TABLE public.incident_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "incident_upd_public_read" ON public.incident_updates FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.incidents i WHERE i.id = incident_id AND i.is_public = true));
CREATE POLICY "incident_upd_admin_all" ON public.incident_updates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- On-call rotations
CREATE TABLE public.oncall_rotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  handoff_day INT NOT NULL DEFAULT 1,
  handoff_hour INT NOT NULL DEFAULT 9,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.oncall_rotations TO authenticated;
GRANT ALL ON public.oncall_rotations TO service_role;
ALTER TABLE public.oncall_rotations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "oncall_rot_read" ON public.oncall_rotations FOR SELECT TO authenticated USING (true);
CREATE POLICY "oncall_rot_admin" ON public.oncall_rotations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.oncall_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rotation_id UUID NOT NULL REFERENCES public.oncall_rotations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.oncall_shifts TO authenticated;
GRANT ALL ON public.oncall_shifts TO service_role;
ALTER TABLE public.oncall_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "oncall_shift_read" ON public.oncall_shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "oncall_shift_admin" ON public.oncall_shifts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_oncall_shifts_range ON public.oncall_shifts(rotation_id, starts_at, ends_at);

-- Postmortems
CREATE TABLE public.postmortems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  root_cause TEXT,
  timeline TEXT,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  published BOOLEAN NOT NULL DEFAULT false,
  authored_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(incident_id)
);
GRANT SELECT ON public.postmortems TO anon, authenticated;
GRANT ALL ON public.postmortems TO service_role;
ALTER TABLE public.postmortems ENABLE ROW LEVEL SECURITY;
CREATE POLICY "postmortem_public_read" ON public.postmortems FOR SELECT TO anon, authenticated USING (published = true);
CREATE POLICY "postmortem_admin_all" ON public.postmortems FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- updated_at triggers (reuse existing function if present)
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_slo_def_updated BEFORE UPDATE ON public.slo_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_incidents_updated BEFORE UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_oncall_rot_updated BEFORE UPDATE ON public.oncall_rotations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_postmortems_updated BEFORE UPDATE ON public.postmortems
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

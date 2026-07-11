
-- dsr_requests
CREATE TABLE public.dsr_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_email TEXT NOT NULL,
  subject_user_id UUID,
  kind TEXT NOT NULL CHECK (kind IN ('access','erasure','rectification','portability')),
  status TEXT NOT NULL DEFAULT 'pending_verification',
  region TEXT,
  notes TEXT,
  retention_notes JSONB,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verified_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dsr_requests TO authenticated;
GRANT ALL ON public.dsr_requests TO service_role;
ALTER TABLE public.dsr_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dsr_requests admin all" ON public.dsr_requests FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "dsr_requests file own" ON public.dsr_requests FOR INSERT TO authenticated
  WITH CHECK (subject_user_id = auth.uid() OR subject_user_id IS NULL);
CREATE POLICY "dsr_requests read own" ON public.dsr_requests FOR SELECT TO authenticated
  USING (subject_user_id = auth.uid());
CREATE TRIGGER update_dsr_requests_updated_at BEFORE UPDATE ON public.dsr_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- dsr_exports
CREATE TABLE public.dsr_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.dsr_requests(id) ON DELETE CASCADE,
  storage_path TEXT,
  size_bytes BIGINT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dsr_exports TO authenticated;
GRANT ALL ON public.dsr_exports TO service_role;
ALTER TABLE public.dsr_exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dsr_exports admin all" ON public.dsr_exports FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "dsr_exports read own" ON public.dsr_exports FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.dsr_requests r WHERE r.id = request_id AND r.subject_user_id = auth.uid()));

-- tenant_regions
CREATE TABLE public.tenant_regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region TEXT NOT NULL UNIQUE CHECK (region IN ('us','eu','ap')),
  label TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tenant_regions TO anon, authenticated;
GRANT ALL ON public.tenant_regions TO service_role;
ALTER TABLE public.tenant_regions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_regions public read" ON public.tenant_regions FOR SELECT USING (true);
CREATE POLICY "tenant_regions admin write" ON public.tenant_regions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
INSERT INTO public.tenant_regions (region, label) VALUES ('us','United States'),('eu','European Union'),('ap','Asia Pacific');

-- evidence_artifacts
CREATE TABLE public.evidence_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  control_id TEXT NOT NULL,
  artifact_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT false,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX evidence_artifacts_control_idx ON public.evidence_artifacts (control_id, collected_at DESC);
GRANT SELECT ON public.evidence_artifacts TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.evidence_artifacts TO authenticated;
GRANT ALL ON public.evidence_artifacts TO service_role;
ALTER TABLE public.evidence_artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "evidence public read" ON public.evidence_artifacts FOR SELECT USING (is_public = true);
CREATE POLICY "evidence admin all" ON public.evidence_artifacts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));

-- subprocessors
CREATE TABLE public.subprocessors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  purpose TEXT NOT NULL,
  region TEXT NOT NULL,
  website TEXT,
  notice_scheduled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subprocessors TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.subprocessors TO authenticated;
GRANT ALL ON public.subprocessors TO service_role;
ALTER TABLE public.subprocessors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subprocessors public read" ON public.subprocessors FOR SELECT USING (true);
CREATE POLICY "subprocessors admin write" ON public.subprocessors FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
CREATE TRIGGER update_subprocessors_updated_at BEFORE UPDATE ON public.subprocessors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- legal_holds
CREATE TABLE public.legal_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL,
  subject_id UUID,
  reason TEXT NOT NULL,
  citation TEXT,
  released_at TIMESTAMPTZ,
  release_reason TEXT,
  created_by UUID DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_holds TO authenticated;
GRANT ALL ON public.legal_holds TO service_role;
ALTER TABLE public.legal_holds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "legal_holds admin all" ON public.legal_holds FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'super_admin'::app_role));
CREATE TRIGGER update_legal_holds_updated_at BEFORE UPDATE ON public.legal_holds
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

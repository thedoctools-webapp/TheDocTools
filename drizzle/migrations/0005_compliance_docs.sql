-- Phase 4 | Compliance Center records that back the public trust badges.
CREATE TABLE IF NOT EXISTS public.compliance_docs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  framework TEXT,
  status TEXT NOT NULL DEFAULT 'planned',
  evidence_url TEXT,
  owner TEXT,
  reviewed_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ,
  is_public BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.compliance_docs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.compliance_docs TO authenticated;
GRANT ALL ON public.compliance_docs TO service_role;
ALTER TABLE public.compliance_docs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "compliance_docs public read" ON public.compliance_docs
  FOR SELECT USING (is_public OR public.has_permission(auth.uid(), 'compliance.manage'));
CREATE POLICY "compliance_docs manage" ON public.compliance_docs FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'compliance.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'compliance.manage'));


CREATE TABLE public.siem_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ON public.siem_tokens (token_hash) WHERE revoked_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.siem_tokens TO authenticated;
GRANT ALL ON public.siem_tokens TO service_role;
ALTER TABLE public.siem_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage SIEM tokens"
  ON public.siem_tokens FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.audit_export_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  requested_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  format TEXT NOT NULL CHECK (format IN ('csv','json','ndjson')),
  range_start TIMESTAMPTZ NOT NULL,
  range_end TIMESTAMPTZ NOT NULL,
  row_count INTEGER,
  bytes INTEGER,
  status TEXT NOT NULL DEFAULT 'completed',
  storage_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.audit_export_jobs TO authenticated;
GRANT ALL ON public.audit_export_jobs TO service_role;
ALTER TABLE public.audit_export_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view export jobs"
  ON public.audit_export_jobs FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins create export jobs"
  ON public.audit_export_jobs FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND requested_by = auth.uid());

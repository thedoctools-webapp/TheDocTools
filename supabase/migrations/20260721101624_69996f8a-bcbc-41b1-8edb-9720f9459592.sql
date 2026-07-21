
ALTER TABLE public.tenant_domains
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS last_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS attempts int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_error text;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS scim_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.restore_drills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  drill_type text NOT NULL DEFAULT 'monthly',
  region text,
  status text NOT NULL DEFAULT 'running',
  checksum text,
  duration_ms int,
  row_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  artifact_url text,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restore_drills TO authenticated;
GRANT ALL ON public.restore_drills TO service_role;
ALTER TABLE public.restore_drills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "restore_drills admin" ON public.restore_drills FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

CREATE TABLE IF NOT EXISTS public.dr_failover_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_region text NOT NULL,
  to_region text NOT NULL,
  status text NOT NULL DEFAULT 'drill',
  rto_seconds int,
  rpo_seconds int,
  notes text,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dr_failover_events TO authenticated;
GRANT ALL ON public.dr_failover_events TO service_role;
ALTER TABLE public.dr_failover_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dr_failover_events admin" ON public.dr_failover_events FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

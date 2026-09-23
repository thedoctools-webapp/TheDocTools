-- Admin delivery roadmap ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roadmap_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  summary text,
  owner text,
  status text NOT NULL DEFAULT 'planned',
  target_date date,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roadmap_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id uuid NOT NULL REFERENCES public.roadmap_phases(id) ON DELETE CASCADE,
  title text NOT NULL,
  owner text,
  status text NOT NULL DEFAULT 'planned',
  completion integer NOT NULL DEFAULT 0,
  due_date date,
  depends_on text,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS roadmap_milestones_phase_idx ON public.roadmap_milestones(phase_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_phases TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.roadmap_milestones TO authenticated;
GRANT ALL ON public.roadmap_phases TO service_role;
GRANT ALL ON public.roadmap_milestones TO service_role;

ALTER TABLE public.roadmap_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff read roadmap phases" ON public.roadmap_phases
  FOR SELECT TO authenticated USING (public.has_permission(auth.uid(), 'system.view'));
CREATE POLICY "admins write roadmap phases" ON public.roadmap_phases
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

CREATE POLICY "staff read roadmap milestones" ON public.roadmap_milestones
  FOR SELECT TO authenticated USING (public.has_permission(auth.uid(), 'system.view'));
CREATE POLICY "admins write roadmap milestones" ON public.roadmap_milestones
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

-- Two-factor recovery codes ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.mfa_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code_hash text NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mfa_recovery_codes_user_idx ON public.mfa_recovery_codes(user_id);

GRANT SELECT, INSERT, DELETE ON public.mfa_recovery_codes TO authenticated;
GRANT ALL ON public.mfa_recovery_codes TO service_role;
ALTER TABLE public.mfa_recovery_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own recovery codes read" ON public.mfa_recovery_codes
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own recovery codes insert" ON public.mfa_recovery_codes
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own recovery codes delete" ON public.mfa_recovery_codes
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Trusted devices -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trusted_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device_hash text NOT NULL,
  label text,
  user_agent text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_hash)
);
CREATE INDEX IF NOT EXISTS trusted_devices_user_idx ON public.trusted_devices(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trusted_devices TO authenticated;
GRANT ALL ON public.trusted_devices TO service_role;
ALTER TABLE public.trusted_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own trusted devices" ON public.trusted_devices
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Seed the remaining delivery phases -----------------------------------------
INSERT INTO public.roadmap_phases (title, summary, owner, status, sort_order)
SELECT * FROM (VALUES
  ('Tool consolidation', 'Fold duplicate tool pages and extend output checks to the top 60 tools.', 'Platform', 'in_progress', 1),
  ('Batch mode everywhere', 'Multi-file queues and ZIP downloads in the shared PDF and image engines.', 'Platform', 'planned', 2),
  ('High-demand additions', 'New tools in waves A-D based on search demand.', 'Growth', 'planned', 3),
  ('Device polish', 'Per-tool responsive and performance polish pass.', 'Design', 'planned', 4),
  ('Trust and performance', 'Size limits, cancel support and lazily loaded engines.', 'Platform', 'planned', 5),
  ('Billing activation', 'Wire a real payment provider once credentials are supplied.', 'Ops', 'blocked', 6)
) AS v(title, summary, owner, status, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.roadmap_phases);
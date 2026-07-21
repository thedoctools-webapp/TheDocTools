
-- 1) Moderation actions history for listings + versions
CREATE TABLE IF NOT EXISTS public.listing_moderation_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  version_id uuid REFERENCES public.listing_versions(id) ON DELETE SET NULL,
  action text NOT NULL, -- 'approved' | 'rejected' | 'changes_requested' | 'unpublished' | 'flagged'
  reason text,
  notes text,
  moderator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mod_actions_listing ON public.listing_moderation_actions(listing_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listing_moderation_actions TO authenticated;
GRANT ALL ON public.listing_moderation_actions TO service_role;
ALTER TABLE public.listing_moderation_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mod actions admin write" ON public.listing_moderation_actions FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "mod actions developer read own" ON public.listing_moderation_actions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.marketplace_listings l WHERE l.id = listing_id AND l.developer_id = auth.uid()));

-- 2) Developer tax forms
CREATE TABLE IF NOT EXISTS public.developer_tax_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  form_type text NOT NULL, -- 'W-9' | 'W-8BEN' | 'W-8BEN-E'
  status text NOT NULL DEFAULT 'submitted', -- submitted | approved | rejected | expired
  tax_id_last4 text,
  country text,
  legal_name text,
  business_name text,
  file_url text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  expires_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tax_forms_dev ON public.developer_tax_forms(developer_id, submitted_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_tax_forms TO authenticated;
GRANT ALL ON public.developer_tax_forms TO service_role;
ALTER TABLE public.developer_tax_forms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tax forms self manage" ON public.developer_tax_forms FOR ALL TO authenticated
  USING (developer_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (developer_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE TRIGGER trg_tax_forms_updated BEFORE UPDATE ON public.developer_tax_forms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Revenue share configuration (per-listing override optional)
CREATE TABLE IF NOT EXISTS public.revenue_share_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES public.marketplace_listings(id) ON DELETE CASCADE UNIQUE,
  developer_bps int NOT NULL DEFAULT 7000, -- 70.00%
  platform_bps int NOT NULL DEFAULT 3000,  -- 30.00%
  effective_from timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (developer_bps + platform_bps = 10000)
);
GRANT SELECT ON public.revenue_share_config TO authenticated;
GRANT ALL ON public.revenue_share_config TO service_role;
ALTER TABLE public.revenue_share_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "rev share read all auth" ON public.revenue_share_config FOR SELECT TO authenticated USING (true);
CREATE POLICY "rev share admin write" ON public.revenue_share_config FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE TRIGGER trg_rev_share_updated BEFORE UPDATE ON public.revenue_share_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Ledger per period/listing
CREATE TABLE IF NOT EXISTS public.revenue_share_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  installs int NOT NULL DEFAULT 0,
  gross_cents bigint NOT NULL DEFAULT 0,
  developer_share_cents bigint NOT NULL DEFAULT 0,
  platform_share_cents bigint NOT NULL DEFAULT 0,
  developer_bps int NOT NULL DEFAULT 7000,
  reconciled_at timestamptz NOT NULL DEFAULT now(),
  payout_run_id uuid REFERENCES public.developer_payout_runs(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'accrued', -- accrued | included_in_payout | paid | reversed
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, period_start, period_end)
);
CREATE INDEX IF NOT EXISTS idx_ledger_dev ON public.revenue_share_ledger(developer_id, period_end DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_run ON public.revenue_share_ledger(payout_run_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.revenue_share_ledger TO authenticated;
GRANT ALL ON public.revenue_share_ledger TO service_role;
ALTER TABLE public.revenue_share_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ledger admin all" ON public.revenue_share_ledger FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "ledger developer read own" ON public.revenue_share_ledger FOR SELECT TO authenticated
  USING (developer_id = auth.uid());

-- 5) Install analytics daily rollup
CREATE TABLE IF NOT EXISTS public.listing_install_daily (
  listing_id uuid NOT NULL REFERENCES public.marketplace_listings(id) ON DELETE CASCADE,
  day date NOT NULL,
  installs int NOT NULL DEFAULT 0,
  unique_workspaces int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, day)
);
GRANT SELECT ON public.listing_install_daily TO authenticated;
GRANT ALL ON public.listing_install_daily TO service_role;
ALTER TABLE public.listing_install_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "install daily developer read own" ON public.listing_install_daily FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.marketplace_listings l WHERE l.id = listing_id AND (l.developer_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))));
CREATE POLICY "install daily admin write" ON public.listing_install_daily FOR ALL TO authenticated
  USING (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));

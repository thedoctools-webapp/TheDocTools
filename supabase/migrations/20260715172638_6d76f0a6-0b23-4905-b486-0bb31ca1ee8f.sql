
-- Payout runs
CREATE TABLE public.developer_payout_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'draft', -- draft | approved | processing | paid | failed
  currency text NOT NULL DEFAULT 'USD',
  totals_cents bigint NOT NULL DEFAULT 0,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_payout_runs TO authenticated;
GRANT ALL ON public.developer_payout_runs TO service_role;
ALTER TABLE public.developer_payout_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view payout runs"
  ON public.developer_payout_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "Admins manage payout runs"
  ON public.developer_payout_runs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE TRIGGER trg_payout_runs_updated BEFORE UPDATE ON public.developer_payout_runs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Developer payouts
CREATE TABLE public.developer_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.developer_payout_runs(id) ON DELETE CASCADE,
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.marketplace_listings(id) ON DELETE SET NULL,
  amount_cents bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'pending', -- pending | approved | paid | failed
  external_ref text,
  paid_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_payouts TO authenticated;
GRANT ALL ON public.developer_payouts TO service_role;
ALTER TABLE public.developer_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all payouts"
  ON public.developer_payouts FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
    OR developer_id = auth.uid());
CREATE POLICY "Admins manage payouts"
  ON public.developer_payouts FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));

CREATE INDEX idx_payouts_run ON public.developer_payouts(run_id);
CREATE INDEX idx_payouts_developer ON public.developer_payouts(developer_id);
CREATE TRIGGER trg_payouts_updated BEFORE UPDATE ON public.developer_payouts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Compute payouts for a period: aggregate installs * listing price per developer/listing
CREATE OR REPLACE FUNCTION public.compute_developer_payouts(
  p_period_start timestamptz,
  p_period_end timestamptz
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_run_id uuid;
  v_total bigint := 0;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  INSERT INTO public.developer_payout_runs (period_start, period_end, status, created_by)
  VALUES (p_period_start, p_period_end, 'draft', auth.uid())
  RETURNING id INTO v_run_id;

  INSERT INTO public.developer_payouts (run_id, developer_id, listing_id, amount_cents, currency, status)
  SELECT v_run_id,
         ml.developer_id,
         ml.id,
         COALESCE(ml.price_cents,0) * COUNT(li.id),
         ml.currency,
         'pending'
  FROM public.listing_installs li
  JOIN public.marketplace_listings ml ON ml.id = li.listing_id
  WHERE li.installed_at >= p_period_start
    AND li.installed_at <  p_period_end
    AND COALESCE(ml.price_cents,0) > 0
  GROUP BY ml.developer_id, ml.id, ml.currency
  HAVING COUNT(li.id) > 0;

  SELECT COALESCE(SUM(amount_cents),0) INTO v_total
  FROM public.developer_payouts WHERE run_id = v_run_id;

  UPDATE public.developer_payout_runs SET totals_cents = v_total WHERE id = v_run_id;

  RETURN v_run_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.compute_developer_payouts(timestamptz, timestamptz) TO authenticated;

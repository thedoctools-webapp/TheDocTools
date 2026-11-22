CREATE OR REPLACE FUNCTION public.compute_developer_payouts(
  p_period_start timestamptz,
  p_period_end timestamptz
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  RAISE EXCEPTION 'verified_marketplace_purchase_source_required' USING ERRCODE = '55000';
END;
$$;

COMMENT ON FUNCTION public.compute_developer_payouts(timestamptz, timestamptz)
  IS 'Payout generation is intentionally disabled until marketplace purchases have a trusted verification source.';

REVOKE EXECUTE ON FUNCTION public.compute_developer_payouts(timestamptz, timestamptz) FROM anon;

DROP POLICY IF EXISTS "approvals_admin_all" ON public.ai_agent_approvals;
DROP POLICY IF EXISTS "Admins manage agent approvals" ON public.ai_agent_approvals;
DROP POLICY IF EXISTS "Admins view agent approvals" ON public.ai_agent_approvals;
DROP POLICY IF EXISTS "Admins decide independent agent approvals" ON public.ai_agent_approvals;

CREATE POLICY "Admins view agent approvals" ON public.ai_agent_approvals
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

CREATE POLICY "Admins decide independent agent approvals" ON public.ai_agent_approvals
  FOR UPDATE TO authenticated
  USING (
    (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
    AND requested_by IS DISTINCT FROM auth.uid()
    AND status = 'pending'
  )
  WITH CHECK (
    (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    )
    AND requested_by IS DISTINCT FROM auth.uid()
    AND decided_by = auth.uid()
    AND status IN ('approved', 'rejected')
  );

REVOKE INSERT, DELETE ON public.ai_agent_approvals FROM authenticated;
GRANT SELECT, UPDATE ON public.ai_agent_approvals TO authenticated;
GRANT ALL ON public.ai_agent_approvals TO service_role;
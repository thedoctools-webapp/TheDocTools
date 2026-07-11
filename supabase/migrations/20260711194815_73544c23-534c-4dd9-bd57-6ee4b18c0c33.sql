ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS external_id text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_external_uidx
  ON public.subscriptions(provider, external_id) WHERE external_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_provider_external_uidx
  ON public.invoices(provider, external_id) WHERE external_id IS NOT NULL;

CREATE TABLE public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  event_type text NOT NULL,
  external_event_id text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz,
  processing_error text,
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_event_id)
);
GRANT SELECT ON public.billing_webhook_events TO authenticated;
GRANT ALL ON public.billing_webhook_events TO service_role;
ALTER TABLE public.billing_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "billing_webhook_events admin read" ON public.billing_webhook_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX billing_webhook_events_processed_idx ON public.billing_webhook_events(processed_at) WHERE processed_at IS NULL;
CREATE INDEX billing_webhook_events_type_idx ON public.billing_webhook_events(event_type, received_at DESC);

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL,
  subscription_id uuid,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, workspace_id)
);
GRANT SELECT, INSERT ON public.coupon_redemptions TO authenticated;
GRANT ALL ON public.coupon_redemptions TO service_role;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupon_redemptions member read" ON public.coupon_redemptions FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id, auth.uid())
    OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "coupon_redemptions member write" ON public.coupon_redemptions FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, auth.uid()));
CREATE INDEX coupon_redemptions_workspace_idx ON public.coupon_redemptions(workspace_id);

CREATE OR REPLACE FUNCTION public.enforce_invoice_immutability() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status IN ('issued','paid','void') THEN
    IF (NEW.status IS DISTINCT FROM OLD.status
        AND NOT (OLD.status = 'issued' AND NEW.status IN ('paid','void'))) THEN
      RAISE EXCEPTION 'invoice status transition % -> % not allowed', OLD.status, NEW.status
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.total IS DISTINCT FROM OLD.total OR NEW.currency IS DISTINCT FROM OLD.currency THEN
      RAISE EXCEPTION 'issued invoice financial fields are immutable' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_invoices_immutability BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.enforce_invoice_immutability();
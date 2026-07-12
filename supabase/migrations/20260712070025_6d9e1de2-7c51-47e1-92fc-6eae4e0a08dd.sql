
-- 1) Status/type CHECK constraints
ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('trialing','active','past_due','canceled','unpaid','paused','incomplete','incomplete_expired'));

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_billing_cycle_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_billing_cycle_check
  CHECK (billing_cycle IN ('monthly','yearly'));

ALTER TABLE public.workspace_subscriptions DROP CONSTRAINT IF EXISTS workspace_subscriptions_status_check;
ALTER TABLE public.workspace_subscriptions ADD CONSTRAINT workspace_subscriptions_status_check
  CHECK (status IN ('trialing','active','past_due','canceled','unpaid','paused','incomplete'));

ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_status_check;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_status_check
  CHECK (status IN ('draft','open','issued','paid','void','uncollectible','refunded'));

ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_discount_type_check;
ALTER TABLE public.coupons ADD CONSTRAINT coupons_discount_type_check
  CHECK (discount_type IN ('percent','fixed'));

ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_discount_value_check;
ALTER TABLE public.coupons ADD CONSTRAINT coupons_discount_value_check
  CHECK (discount_value >= 0 AND (discount_type <> 'percent' OR discount_value <= 100));

-- Case-insensitive coupon lookup
CREATE UNIQUE INDEX IF NOT EXISTS coupons_code_lower_idx ON public.coupons (lower(code));

-- 2) Performance indexes
CREATE INDEX IF NOT EXISTS invoices_user_created_idx
  ON public.invoices (user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS subscriptions_user_status_idx
  ON public.subscriptions (user_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS usage_records_user_feature_time_idx
  ON public.usage_records (user_id, feature_slug, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_sub_idx
  ON public.subscriptions (provider, provider_subscription_id)
  WHERE provider IS NOT NULL AND provider_subscription_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_provider_invoice_idx
  ON public.invoices (provider, provider_invoice_id)
  WHERE provider IS NOT NULL AND provider_invoice_id IS NOT NULL;

-- 3) Coupon redemption helper
CREATE OR REPLACE FUNCTION public.redeem_coupon(_code text, _workspace_id uuid, _subscription_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _c public.coupons%ROWTYPE;
  _existing uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF NOT public.is_workspace_member(_workspace_id, auth.uid()) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO _c FROM public.coupons WHERE lower(code) = lower(_code) FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'invalid_code'); END IF;
  IF NOT _c.is_active THEN RETURN jsonb_build_object('ok', false, 'error', 'inactive'); END IF;
  IF _c.valid_from IS NOT NULL AND _c.valid_from > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_yet_valid');
  END IF;
  IF _c.valid_until IS NOT NULL AND _c.valid_until < now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'expired');
  END IF;
  IF _c.max_redemptions IS NOT NULL AND _c.redemptions_count >= _c.max_redemptions THEN
    RETURN jsonb_build_object('ok', false, 'error', 'max_redemptions_reached');
  END IF;

  SELECT id INTO _existing FROM public.coupon_redemptions
    WHERE coupon_id = _c.id AND workspace_id = _workspace_id;
  IF _existing IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_redeemed');
  END IF;

  INSERT INTO public.coupon_redemptions (coupon_id, workspace_id, subscription_id)
  VALUES (_c.id, _workspace_id, _subscription_id);

  UPDATE public.coupons
     SET redemptions_count = redemptions_count + 1, updated_at = now()
   WHERE id = _c.id;

  RETURN jsonb_build_object(
    'ok', true, 'coupon_id', _c.id,
    'discount_type', _c.discount_type, 'discount_value', _c.discount_value
  );
END $$;

-- 4) Metered usage helper
CREATE OR REPLACE FUNCTION public.record_usage(_feature_slug text, _quantity bigint DEFAULT 1, _metadata jsonb DEFAULT '{}'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _feature_slug IS NULL OR length(_feature_slug) = 0 OR length(_feature_slug) > 128 THEN
    RAISE EXCEPTION 'invalid_feature_slug';
  END IF;
  IF COALESCE(_quantity, 0) <= 0 THEN
    RAISE EXCEPTION 'invalid_quantity';
  END IF;
  INSERT INTO public.usage_records (user_id, feature_slug, quantity, metadata)
  VALUES (auth.uid(), _feature_slug, _quantity, COALESCE(_metadata, '{}'::jsonb))
  RETURNING id INTO _id;
  RETURN _id;
END $$;

-- 5) Idempotent billing webhook processing
CREATE OR REPLACE FUNCTION public.claim_billing_webhook_event(
  _provider text, _external_event_id text, _event_type text, _payload jsonb
) RETURNS TABLE (id uuid, already_processed boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _row public.billing_webhook_events%ROWTYPE;
BEGIN
  SELECT * INTO _row FROM public.billing_webhook_events
    WHERE provider = _provider AND external_event_id = _external_event_id;
  IF FOUND THEN
    RETURN QUERY SELECT _row.id, (_row.processed_at IS NOT NULL);
    RETURN;
  END IF;
  INSERT INTO public.billing_webhook_events (provider, external_event_id, event_type, payload)
  VALUES (_provider, _external_event_id, _event_type, COALESCE(_payload, '{}'::jsonb))
  RETURNING billing_webhook_events.id INTO _row.id;
  RETURN QUERY SELECT _row.id, false;
END $$;

CREATE OR REPLACE FUNCTION public.mark_billing_webhook_processed(_id uuid, _error text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.billing_webhook_events
     SET processed_at = now(),
         processing_error = _error
   WHERE id = _id;
END $$;

-- 6) Ensure only one default payment method per user
CREATE UNIQUE INDEX IF NOT EXISTS payment_methods_default_per_user_idx
  ON public.payment_methods (user_id) WHERE is_default = true;

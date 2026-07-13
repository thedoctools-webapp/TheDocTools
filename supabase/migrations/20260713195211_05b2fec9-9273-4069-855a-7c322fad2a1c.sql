
-- Plans
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  price_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  interval text NOT NULL DEFAULT 'month' CHECK (interval IN ('month','year','one_time')),
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  credits_included integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plans TO authenticated, anon;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans public read active" ON public.plans FOR SELECT USING (is_active OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE POLICY "plans admin write" ON public.plans FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

-- Subscriptions
CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.plans(id),
  provider text NOT NULL CHECK (provider IN ('stripe','paddle','manual')),
  external_id text,
  status text NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing','active','past_due','canceled','incomplete','paused')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at timestamptz,
  canceled_at timestamptz,
  trial_end timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (workspace_id IS NOT NULL OR user_id IS NOT NULL)
);
CREATE UNIQUE INDEX idx_subscriptions_provider_ext ON public.subscriptions(provider, external_id) WHERE external_id IS NOT NULL;
CREATE UNIQUE INDEX idx_subscriptions_active_workspace ON public.subscriptions(workspace_id) WHERE status IN ('trialing','active','past_due') AND workspace_id IS NOT NULL;
CREATE INDEX idx_subscriptions_user ON public.subscriptions(user_id);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subs own or workspace read" ON public.subscriptions FOR SELECT TO authenticated USING (
  user_id = auth.uid()
  OR (workspace_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.workspace_id = subscriptions.workspace_id AND wm.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- Invoices (immutable once issued)
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
  provider text NOT NULL CHECK (provider IN ('stripe','paddle','manual')),
  external_id text,
  number text,
  amount_cents integer NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL CHECK (status IN ('draft','open','paid','void','uncollectible','refunded')),
  hosted_url text,
  pdf_url text,
  issued_at timestamptz,
  paid_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_invoices_provider_ext ON public.invoices(provider, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_invoices_user ON public.invoices(user_id, issued_at DESC);
CREATE INDEX idx_invoices_workspace ON public.invoices(workspace_id, issued_at DESC);
GRANT SELECT ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invoices own read" ON public.invoices FOR SELECT TO authenticated USING (
  user_id = auth.uid()
  OR (workspace_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.workspace_members wm WHERE wm.workspace_id = invoices.workspace_id AND wm.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- Enforce invoice immutability once issued
CREATE OR REPLACE FUNCTION public.enforce_invoice_immutability()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status IN ('paid','void','refunded') AND (
    NEW.amount_cents IS DISTINCT FROM OLD.amount_cents OR
    NEW.currency IS DISTINCT FROM OLD.currency OR
    NEW.issued_at IS DISTINCT FROM OLD.issued_at OR
    NEW.number IS DISTINCT FROM OLD.number
  ) THEN
    RAISE EXCEPTION 'invoice is immutable once %', OLD.status;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_invoice_immutable BEFORE UPDATE ON public.invoices
  FOR EACH ROW EXECUTE FUNCTION public.enforce_invoice_immutability();

-- Coupons
CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text,
  percent_off numeric(5,2) CHECK (percent_off IS NULL OR (percent_off > 0 AND percent_off <= 100)),
  amount_off_cents integer CHECK (amount_off_cents IS NULL OR amount_off_cents > 0),
  currency text DEFAULT 'USD',
  duration text NOT NULL DEFAULT 'once' CHECK (duration IN ('once','repeating','forever')),
  duration_in_months integer,
  max_redemptions integer,
  redemptions integer NOT NULL DEFAULT 0,
  expires_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (percent_off IS NOT NULL OR amount_off_cents IS NOT NULL)
);
GRANT SELECT ON public.coupons TO authenticated;
GRANT ALL ON public.coupons TO service_role;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupons lookup active" ON public.coupons FOR SELECT TO authenticated USING (active);
CREATE POLICY "coupons admin manage" ON public.coupons FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));

-- Coupon redemptions
CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE SET NULL,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_coupon_redemptions_coupon ON public.coupon_redemptions(coupon_id);
CREATE INDEX idx_coupon_redemptions_user ON public.coupon_redemptions(user_id);
GRANT SELECT ON public.coupon_redemptions TO authenticated;
GRANT ALL ON public.coupon_redemptions TO service_role;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "coupon redemption own read" ON public.coupon_redemptions FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- Billing webhook events (idempotency store)
CREATE TABLE public.billing_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL CHECK (provider IN ('stripe','paddle')),
  event_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  signature text,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  process_error text,
  UNIQUE (provider, event_id)
);
CREATE INDEX idx_billing_webhook_unprocessed ON public.billing_webhook_events(provider, received_at) WHERE processed_at IS NULL;
GRANT ALL ON public.billing_webhook_events TO service_role;
ALTER TABLE public.billing_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "billing webhook admin read" ON public.billing_webhook_events FOR SELECT TO authenticated USING (
  has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role)
);

-- Atomic credit debit
CREATE OR REPLACE FUNCTION public.debit_ai_credits(_user_id uuid, _amount numeric, _reason text, _ref_id uuid DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_balance numeric;
BEGIN
  IF _amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  INSERT INTO public.ai_credits (user_id, balance, lifetime_used)
    VALUES (_user_id, 0, 0)
    ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.ai_credits
    SET balance = balance - _amount,
        lifetime_used = lifetime_used + _amount,
        updated_at = now()
    WHERE user_id = _user_id AND balance >= _amount
    RETURNING balance INTO new_balance;
  IF new_balance IS NULL THEN
    RAISE EXCEPTION 'insufficient_credits' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.ai_credit_ledger (user_id, delta, reason, ref_id)
    VALUES (_user_id, -_amount, _reason, _ref_id);
  RETURN new_balance;
END;
$$;

-- Atomic credit grant
CREATE OR REPLACE FUNCTION public.grant_ai_credits(_user_id uuid, _amount numeric, _reason text, _ref_id uuid DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_balance numeric;
BEGIN
  IF _amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  INSERT INTO public.ai_credits (user_id, balance, lifetime_granted)
    VALUES (_user_id, _amount, _amount)
    ON CONFLICT (user_id) DO UPDATE
      SET balance = ai_credits.balance + EXCLUDED.balance,
          lifetime_granted = ai_credits.lifetime_granted + EXCLUDED.lifetime_granted,
          updated_at = now()
    RETURNING balance INTO new_balance;
  INSERT INTO public.ai_credit_ledger (user_id, delta, reason, ref_id)
    VALUES (_user_id, _amount, _reason, _ref_id);
  RETURN new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.debit_ai_credits(uuid, numeric, text, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.debit_ai_credits(uuid, numeric, text, uuid) TO service_role;
REVOKE ALL ON FUNCTION public.grant_ai_credits(uuid, numeric, text, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_ai_credits(uuid, numeric, text, uuid) TO service_role;

-- Updated_at triggers
CREATE TRIGGER trg_plans_updated BEFORE UPDATE ON public.plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_subs_updated BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_coupons_updated BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed plans
INSERT INTO public.plans (code, name, description, price_cents, interval, credits_included, sort_order, features) VALUES
  ('free',     'Free',     'Get started with essential tools',      0,    'month',   50,  1, '{"tools":"all","support":"community","seats":1}'::jsonb),
  ('pro',      'Pro',      'For professionals and power users',     1900, 'month',  1000, 2, '{"tools":"all","support":"priority","seats":1,"history_days":90}'::jsonb),
  ('business', 'Business', 'Teams, SSO, and advanced controls',     4900, 'month',  5000, 3, '{"tools":"all","support":"priority","seats":10,"sso":true,"audit":true}'::jsonb)
ON CONFLICT (code) DO NOTHING;

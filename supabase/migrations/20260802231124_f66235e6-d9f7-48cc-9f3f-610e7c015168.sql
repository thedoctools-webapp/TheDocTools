
-- ============================================================
-- Phase 8 | Enterprise Payment Architecture
-- All money is stored in integer minor units. No floats anywhere.
-- ============================================================

CREATE TYPE public.pay_provider_kind AS ENUM ('stripe','paddle','paypal','manual');
CREATE TYPE public.pay_env AS ENUM ('sandbox','live');
CREATE TYPE public.pay_status AS ENUM (
  'created','pending','requires_action','authorized','capturing','captured',
  'failed','cancelled','partially_refunded','refunded','disputed','chargeback'
);
CREATE TYPE public.pay_txn_kind AS ENUM (
  'authorization','capture','sale','refund','partial_refund','void','chargeback',
  'chargeback_reversal','fee','payout','adjustment'
);
CREATE TYPE public.pay_refund_status AS ENUM ('pending','succeeded','failed','cancelled');
CREATE TYPE public.pay_risk_level AS ENUM ('low','medium','high','critical');
CREATE TYPE public.pay_risk_decision AS ENUM ('approve','review','challenge','decline');
CREATE TYPE public.pay_fraud_action AS ENUM (
  'block_transaction','require_authentication','require_manual_review',
  'hold_payment','cancel_transaction','flag_customer','restrict_account','release_hold'
);
CREATE TYPE public.pay_event_state AS ENUM ('received','verified','rejected','normalized','processed','failed','ignored');
CREATE TYPE public.pay_recon_severity AS ENUM ('info','warning','critical');
CREATE TYPE public.pay_ledger_side AS ENUM ('debit','credit');

-- ------------------------------------------------------------
-- 1. Providers + provider accounts
-- ------------------------------------------------------------
CREATE TABLE public.pay_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind public.pay_provider_kind NOT NULL UNIQUE,
  display_name text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  supports_authorize_capture boolean NOT NULL DEFAULT true,
  supports_subscriptions boolean NOT NULL DEFAULT true,
  supports_partial_refund boolean NOT NULL DEFAULT true,
  is_merchant_of_record boolean NOT NULL DEFAULT false,
  webhook_signature_scheme text NOT NULL,
  capabilities jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pay_provider_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE CASCADE,
  org_id uuid REFERENCES public.orgs(id) ON DELETE CASCADE,
  environment public.pay_env NOT NULL DEFAULT 'sandbox',
  external_account_id text,
  label text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  priority integer NOT NULL DEFAULT 100,
  settlement_currency text NOT NULL DEFAULT 'USD',
  supported_currencies text[] NOT NULL DEFAULT ARRAY['USD'],
  supported_countries text[] NOT NULL DEFAULT ARRAY[]::text[],
  cost_bps integer NOT NULL DEFAULT 290,
  cost_fixed_minor integer NOT NULL DEFAULT 30,
  health_state text NOT NULL DEFAULT 'unknown',
  health_checked_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0,
  secret_ref text,
  webhook_secret_ref text,
  webhook_secret_ref_previous text,
  secret_rotated_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, environment, label)
);
CREATE INDEX pay_provider_accounts_routing_idx
  ON public.pay_provider_accounts(active, environment, priority)
  WHERE active;

-- ------------------------------------------------------------
-- 2. Customers + payment methods (tokens only, never PAN/CVV)
-- ------------------------------------------------------------
CREATE TABLE public.pay_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  org_id uuid REFERENCES public.orgs(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  provider_account_id uuid REFERENCES public.pay_provider_accounts(id) ON DELETE SET NULL,
  external_customer_id text NOT NULL,
  email text,
  name text,
  billing_country text,
  default_currency text NOT NULL DEFAULT 'USD',
  tax_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, external_customer_id)
);
CREATE INDEX pay_customers_user_idx ON public.pay_customers(user_id);
CREATE INDEX pay_customers_org_idx ON public.pay_customers(org_id);

CREATE TABLE public.pay_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.pay_customers(id) ON DELETE CASCADE,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  external_payment_method_id text NOT NULL,
  type text NOT NULL,
  brand text,
  last_four text,
  exp_month smallint,
  exp_year smallint,
  wallet text,
  bank_name text,
  country text,
  is_default boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  fingerprint text,
  detached_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, external_payment_method_id),
  CONSTRAINT pay_pm_last_four_len CHECK (last_four IS NULL OR length(last_four) <= 4)
);
CREATE INDEX pay_payment_methods_customer_idx ON public.pay_payment_methods(customer_id, status);

-- ------------------------------------------------------------
-- 3. Payments (canonical intents) + transactions
-- ------------------------------------------------------------
CREATE TABLE public.pay_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  user_id uuid,
  customer_id uuid REFERENCES public.pay_customers(id) ON DELETE SET NULL,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  provider_account_id uuid REFERENCES public.pay_provider_accounts(id) ON DELETE SET NULL,
  payment_method_id uuid REFERENCES public.pay_payment_methods(id) ON DELETE SET NULL,
  status public.pay_status NOT NULL DEFAULT 'created',
  intent_kind text NOT NULL DEFAULT 'payment',
  capture_method text NOT NULL DEFAULT 'automatic',
  amount_minor bigint NOT NULL,
  currency text NOT NULL,
  amount_authorized_minor bigint NOT NULL DEFAULT 0,
  amount_captured_minor bigint NOT NULL DEFAULT 0,
  amount_refunded_minor bigint NOT NULL DEFAULT 0,
  amount_fee_minor bigint NOT NULL DEFAULT 0,
  amount_tax_minor bigint NOT NULL DEFAULT 0,
  settlement_currency text,
  settlement_amount_minor bigint,
  exchange_rate numeric(20,10),
  external_payment_id text,
  external_status text,
  client_reference text,
  invoice_id uuid,
  subscription_ref text,
  description text,
  requires_action boolean NOT NULL DEFAULT false,
  next_action jsonb,
  three_ds_status text,
  sca_exemption text,
  failure_code text,
  failure_message text,
  risk_level public.pay_risk_level,
  risk_decision public.pay_risk_decision,
  idempotency_key text NOT NULL,
  fingerprint text,
  authorized_at timestamptz,
  captured_at timestamptz,
  failed_at timestamptz,
  cancelled_at timestamptz,
  refunded_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pay_payments_amount_pos CHECK (amount_minor > 0),
  CONSTRAINT pay_payments_currency_iso CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT pay_payments_refund_bound CHECK (amount_refunded_minor <= amount_captured_minor),
  CONSTRAINT pay_payments_capture_bound CHECK (amount_captured_minor <= amount_minor)
);
CREATE UNIQUE INDEX pay_payments_idem_uk ON public.pay_payments(idempotency_key);
CREATE UNIQUE INDEX pay_payments_external_uk
  ON public.pay_payments(provider_id, external_payment_id)
  WHERE external_payment_id IS NOT NULL;
CREATE INDEX pay_payments_org_created_idx ON public.pay_payments(org_id, created_at DESC);
CREATE INDEX pay_payments_user_created_idx ON public.pay_payments(user_id, created_at DESC);
CREATE INDEX pay_payments_status_idx ON public.pay_payments(status, created_at DESC);
CREATE INDEX pay_payments_recon_idx ON public.pay_payments(provider_id, status, created_at DESC);

CREATE TABLE public.pay_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  provider_account_id uuid REFERENCES public.pay_provider_accounts(id) ON DELETE SET NULL,
  kind public.pay_txn_kind NOT NULL,
  amount_minor bigint NOT NULL,
  currency text NOT NULL,
  fee_minor bigint NOT NULL DEFAULT 0,
  tax_minor bigint NOT NULL DEFAULT 0,
  net_minor bigint NOT NULL DEFAULT 0,
  settlement_currency text,
  settlement_amount_minor bigint,
  exchange_rate numeric(20,10),
  external_transaction_id text,
  external_balance_txn_id text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  settlement_id uuid,
  source_event_id uuid,
  reversal_of uuid REFERENCES public.pay_transactions(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pay_txn_currency_iso CHECK (currency ~ '^[A-Z]{3}$')
);
CREATE UNIQUE INDEX pay_transactions_external_uk
  ON public.pay_transactions(provider_id, external_transaction_id, kind)
  WHERE external_transaction_id IS NOT NULL;
CREATE INDEX pay_transactions_payment_idx ON public.pay_transactions(payment_id, occurred_at);
CREATE INDEX pay_transactions_settlement_idx ON public.pay_transactions(settlement_id);
CREATE INDEX pay_transactions_org_occurred_idx ON public.pay_transactions(org_id, occurred_at DESC);

CREATE TABLE public.pay_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.pay_payments(id) ON DELETE CASCADE,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL,
  reason text,
  status public.pay_refund_status NOT NULL DEFAULT 'pending',
  external_refund_id text,
  idempotency_key text NOT NULL,
  requested_by uuid,
  failure_code text,
  failure_message text,
  succeeded_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pay_refunds_idem_uk ON public.pay_refunds(idempotency_key);
CREATE UNIQUE INDEX pay_refunds_external_uk
  ON public.pay_refunds(provider_id, external_refund_id)
  WHERE external_refund_id IS NOT NULL;
CREATE INDEX pay_refunds_payment_idx ON public.pay_refunds(payment_id, created_at DESC);

-- ------------------------------------------------------------
-- 4. Idempotency + operation journal
-- ------------------------------------------------------------
CREATE TABLE public.pay_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL,
  operation text NOT NULL,
  provider_id uuid REFERENCES public.pay_providers(id) ON DELETE SET NULL,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  actor_id uuid,
  request_fingerprint text NOT NULL,
  provider_request_id text,
  state text NOT NULL DEFAULT 'in_flight',
  attempt integer NOT NULL DEFAULT 1,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  response jsonb,
  error jsonb,
  locked_until timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pay_operations_idem_uk ON public.pay_operations(idempotency_key, operation);
CREATE INDEX pay_operations_state_idx ON public.pay_operations(state, created_at);

-- ------------------------------------------------------------
-- 5. Provider webhook events
-- ------------------------------------------------------------
CREATE TABLE public.pay_provider_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE CASCADE,
  provider_account_id uuid REFERENCES public.pay_provider_accounts(id) ON DELETE SET NULL,
  external_event_id text NOT NULL,
  event_type text NOT NULL,
  api_version text,
  state public.pay_event_state NOT NULL DEFAULT 'received',
  signature_valid boolean NOT NULL DEFAULT false,
  signature_scheme text,
  event_timestamp timestamptz,
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  next_retry_at timestamptz,
  canonical_type text,
  canonical_payload jsonb,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  raw_payload jsonb NOT NULL,
  raw_headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pay_provider_events_dedup_uk
  ON public.pay_provider_events(provider_id, external_event_id);
CREATE INDEX pay_provider_events_pending_idx
  ON public.pay_provider_events(state, next_retry_at)
  WHERE state IN ('verified','normalized','failed');
CREATE INDEX pay_provider_events_type_idx ON public.pay_provider_events(event_type, received_at DESC);

-- ------------------------------------------------------------
-- 6. Fees, settlements
-- ------------------------------------------------------------
CREATE TABLE public.pay_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  provider_account_id uuid REFERENCES public.pay_provider_accounts(id) ON DELETE SET NULL,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  external_payout_id text,
  currency text NOT NULL,
  gross_minor bigint NOT NULL DEFAULT 0,
  fee_minor bigint NOT NULL DEFAULT 0,
  tax_minor bigint NOT NULL DEFAULT 0,
  refund_minor bigint NOT NULL DEFAULT 0,
  adjustment_minor bigint NOT NULL DEFAULT 0,
  net_minor bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  period_start date,
  period_end date,
  settlement_date date,
  transaction_count integer NOT NULL DEFAULT 0,
  report_ref text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pay_settlements_external_uk
  ON public.pay_settlements(provider_id, external_payout_id)
  WHERE external_payout_id IS NOT NULL;
CREATE INDEX pay_settlements_date_idx ON public.pay_settlements(settlement_date DESC);

ALTER TABLE public.pay_transactions
  ADD CONSTRAINT pay_transactions_settlement_fk
  FOREIGN KEY (settlement_id) REFERENCES public.pay_settlements(id) ON DELETE SET NULL;

CREATE TABLE public.pay_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid REFERENCES public.pay_transactions(id) ON DELETE CASCADE,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE CASCADE,
  settlement_id uuid REFERENCES public.pay_settlements(id) ON DELETE SET NULL,
  provider_id uuid NOT NULL REFERENCES public.pay_providers(id) ON DELETE RESTRICT,
  fee_type text NOT NULL,
  amount_minor bigint NOT NULL,
  currency text NOT NULL,
  rate_bps integer,
  fixed_minor bigint,
  tax_on_fee_minor bigint NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_fees_payment_idx ON public.pay_fees(payment_id);
CREATE INDEX pay_fees_settlement_idx ON public.pay_fees(settlement_id);

-- ------------------------------------------------------------
-- 7. Reconciliation
-- ------------------------------------------------------------
CREATE TABLE public.pay_reconciliation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid REFERENCES public.pay_providers(id) ON DELETE SET NULL,
  scope text NOT NULL DEFAULT 'daily',
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'running',
  provider_count integer NOT NULL DEFAULT 0,
  internal_count integer NOT NULL DEFAULT 0,
  matched_count integer NOT NULL DEFAULT 0,
  mismatch_count integer NOT NULL DEFAULT 0,
  provider_gross_minor bigint NOT NULL DEFAULT 0,
  internal_gross_minor bigint NOT NULL DEFAULT 0,
  report jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_recon_runs_period_idx ON public.pay_reconciliation_runs(period_start DESC);

CREATE TABLE public.pay_reconciliation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.pay_reconciliation_runs(id) ON DELETE CASCADE,
  provider_id uuid REFERENCES public.pay_providers(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  transaction_id uuid REFERENCES public.pay_transactions(id) ON DELETE SET NULL,
  external_reference text,
  mismatch_type text NOT NULL,
  severity public.pay_recon_severity NOT NULL DEFAULT 'warning',
  expected jsonb,
  actual jsonb,
  delta_minor bigint,
  currency text,
  resolved boolean NOT NULL DEFAULT false,
  resolved_by uuid,
  resolved_at timestamptz,
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_recon_items_run_idx ON public.pay_reconciliation_items(run_id, severity);
CREATE INDEX pay_recon_items_open_idx ON public.pay_reconciliation_items(resolved, created_at DESC) WHERE NOT resolved;

-- ------------------------------------------------------------
-- 8. Fraud + risk
-- ------------------------------------------------------------
CREATE TABLE public.pay_fraud_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE CASCADE,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  user_id uuid,
  score integer NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  level public.pay_risk_level NOT NULL DEFAULT 'low',
  decision public.pay_risk_decision NOT NULL DEFAULT 'approve',
  requires_review boolean NOT NULL DEFAULT false,
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_risk_score integer,
  provider_risk_level text,
  provider_outcome jsonb,
  evaluator_version text NOT NULL DEFAULT 'v1',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_decision public.pay_risk_decision,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_fraud_payment_idx ON public.pay_fraud_assessments(payment_id);
CREATE INDEX pay_fraud_review_idx ON public.pay_fraud_assessments(requires_review, created_at DESC) WHERE requires_review;

CREATE TABLE public.pay_fraud_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid REFERENCES public.pay_fraud_assessments(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  subject_user_id uuid,
  action public.pay_fraud_action NOT NULL,
  reason text NOT NULL,
  automated boolean NOT NULL DEFAULT true,
  actor_id uuid,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_fraud_actions_payment_idx ON public.pay_fraud_actions(payment_id, created_at DESC);

-- ------------------------------------------------------------
-- 9. Accounting ledger (immutable double entry)
-- ------------------------------------------------------------
CREATE TABLE public.pay_ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  type text NOT NULL,
  normal_side public.pay_ledger_side NOT NULL,
  currency text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pay_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_no bigserial,
  org_id uuid REFERENCES public.orgs(id) ON DELETE SET NULL,
  kind text NOT NULL,
  payment_id uuid REFERENCES public.pay_payments(id) ON DELETE SET NULL,
  transaction_id uuid REFERENCES public.pay_transactions(id) ON DELETE SET NULL,
  refund_id uuid REFERENCES public.pay_refunds(id) ON DELETE SET NULL,
  settlement_id uuid REFERENCES public.pay_settlements(id) ON DELETE SET NULL,
  currency text NOT NULL,
  amount_minor bigint NOT NULL,
  description text,
  effective_at timestamptz NOT NULL DEFAULT now(),
  idempotency_key text NOT NULL,
  reverses_entry_id uuid REFERENCES public.pay_ledger_entries(id) ON DELETE SET NULL,
  posted_by uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pay_ledger_entries_idem_uk ON public.pay_ledger_entries(idempotency_key);
CREATE INDEX pay_ledger_entries_payment_idx ON public.pay_ledger_entries(payment_id);
CREATE INDEX pay_ledger_entries_effective_idx ON public.pay_ledger_entries(effective_at DESC);

CREATE TABLE public.pay_ledger_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.pay_ledger_entries(id) ON DELETE CASCADE,
  account_code text NOT NULL REFERENCES public.pay_ledger_accounts(code) ON DELETE RESTRICT,
  side public.pay_ledger_side NOT NULL,
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  currency text NOT NULL,
  memo text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_ledger_lines_entry_idx ON public.pay_ledger_lines(entry_id);
CREATE INDEX pay_ledger_lines_account_idx ON public.pay_ledger_lines(account_code, created_at DESC);

-- ------------------------------------------------------------
-- Immutability guards: financial history is append-only.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pay_block_mutation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'immutable_financial_record: % on % is not allowed; post a corrective record instead', TG_OP, TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER pay_ledger_entries_immutable
  BEFORE UPDATE OR DELETE ON public.pay_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.pay_block_mutation();
CREATE TRIGGER pay_ledger_lines_immutable
  BEFORE UPDATE OR DELETE ON public.pay_ledger_lines
  FOR EACH ROW EXECUTE FUNCTION public.pay_block_mutation();
CREATE TRIGGER pay_fees_immutable
  BEFORE UPDATE OR DELETE ON public.pay_fees
  FOR EACH ROW EXECUTE FUNCTION public.pay_block_mutation();

CREATE OR REPLACE FUNCTION public.pay_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER pay_providers_touch BEFORE UPDATE ON public.pay_providers
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_provider_accounts_touch BEFORE UPDATE ON public.pay_provider_accounts
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_customers_touch BEFORE UPDATE ON public.pay_customers
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_payment_methods_touch BEFORE UPDATE ON public.pay_payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_payments_touch BEFORE UPDATE ON public.pay_payments
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_refunds_touch BEFORE UPDATE ON public.pay_refunds
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_operations_touch BEFORE UPDATE ON public.pay_operations
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();
CREATE TRIGGER pay_settlements_touch BEFORE UPDATE ON public.pay_settlements
  FOR EACH ROW EXECUTE FUNCTION public.pay_touch_updated_at();

-- ------------------------------------------------------------
-- Helper: org read access (owner/admin) or platform admin
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pay_can_read_org(_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR public.has_role(auth.uid(), 'super_admin')
      OR (
        _org IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.org_memberships m
          WHERE m.org_id = _org AND m.user_id = auth.uid()
            AND m.role IN ('owner','admin')
        )
      );
$$;

CREATE OR REPLACE FUNCTION public.pay_is_platform_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin');
$$;

-- ------------------------------------------------------------
-- GRANTS (read-only for clients; all writes are service_role)
-- ------------------------------------------------------------
GRANT SELECT ON public.pay_providers TO authenticated;
GRANT SELECT ON public.pay_provider_accounts TO authenticated;
GRANT SELECT ON public.pay_customers TO authenticated;
GRANT SELECT ON public.pay_payment_methods TO authenticated;
GRANT SELECT ON public.pay_payments TO authenticated;
GRANT SELECT ON public.pay_transactions TO authenticated;
GRANT SELECT ON public.pay_refunds TO authenticated;
GRANT SELECT ON public.pay_operations TO authenticated;
GRANT SELECT ON public.pay_provider_events TO authenticated;
GRANT SELECT ON public.pay_settlements TO authenticated;
GRANT SELECT ON public.pay_fees TO authenticated;
GRANT SELECT ON public.pay_reconciliation_runs TO authenticated;
GRANT SELECT ON public.pay_reconciliation_items TO authenticated;
GRANT SELECT ON public.pay_fraud_assessments TO authenticated;
GRANT SELECT ON public.pay_fraud_actions TO authenticated;
GRANT SELECT ON public.pay_ledger_accounts TO authenticated;
GRANT SELECT ON public.pay_ledger_entries TO authenticated;
GRANT SELECT ON public.pay_ledger_lines TO authenticated;

GRANT ALL ON public.pay_providers TO service_role;
GRANT ALL ON public.pay_provider_accounts TO service_role;
GRANT ALL ON public.pay_customers TO service_role;
GRANT ALL ON public.pay_payment_methods TO service_role;
GRANT ALL ON public.pay_payments TO service_role;
GRANT ALL ON public.pay_transactions TO service_role;
GRANT ALL ON public.pay_refunds TO service_role;
GRANT ALL ON public.pay_operations TO service_role;
GRANT ALL ON public.pay_provider_events TO service_role;
GRANT ALL ON public.pay_settlements TO service_role;
GRANT ALL ON public.pay_fees TO service_role;
GRANT ALL ON public.pay_reconciliation_runs TO service_role;
GRANT ALL ON public.pay_reconciliation_items TO service_role;
GRANT ALL ON public.pay_fraud_assessments TO service_role;
GRANT ALL ON public.pay_fraud_actions TO service_role;
GRANT ALL ON public.pay_ledger_accounts TO service_role;
GRANT ALL ON public.pay_ledger_entries TO service_role;
GRANT ALL ON public.pay_ledger_lines TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.pay_ledger_entries_entry_no_seq TO service_role;

-- ------------------------------------------------------------
-- RLS
-- ------------------------------------------------------------
ALTER TABLE public.pay_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_provider_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_provider_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_reconciliation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_reconciliation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_fraud_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_fraud_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_ledger_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_ledger_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY pay_providers_read ON public.pay_providers
  FOR SELECT TO authenticated USING (true);

CREATE POLICY pay_provider_accounts_read ON public.pay_provider_accounts
  FOR SELECT TO authenticated USING (public.pay_can_read_org(org_id));

CREATE POLICY pay_customers_read ON public.pay_customers
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.pay_can_read_org(org_id));

CREATE POLICY pay_payment_methods_read ON public.pay_payment_methods
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.pay_customers c
    WHERE c.id = customer_id
      AND (c.user_id = auth.uid() OR public.pay_can_read_org(c.org_id))
  ));

CREATE POLICY pay_payments_read ON public.pay_payments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.pay_can_read_org(org_id));

CREATE POLICY pay_transactions_read ON public.pay_transactions
  FOR SELECT TO authenticated
  USING (public.pay_can_read_org(org_id) OR EXISTS (
    SELECT 1 FROM public.pay_payments p WHERE p.id = payment_id AND p.user_id = auth.uid()
  ));

CREATE POLICY pay_refunds_read ON public.pay_refunds
  FOR SELECT TO authenticated
  USING (public.pay_can_read_org(org_id) OR EXISTS (
    SELECT 1 FROM public.pay_payments p WHERE p.id = payment_id AND p.user_id = auth.uid()
  ));

CREATE POLICY pay_operations_read ON public.pay_operations
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_provider_events_read ON public.pay_provider_events
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_settlements_read ON public.pay_settlements
  FOR SELECT TO authenticated USING (public.pay_can_read_org(org_id));
CREATE POLICY pay_fees_read ON public.pay_fees
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_recon_runs_read ON public.pay_reconciliation_runs
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_recon_items_read ON public.pay_reconciliation_items
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_fraud_assessments_read ON public.pay_fraud_assessments
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin() OR public.pay_can_read_org(org_id));
CREATE POLICY pay_fraud_actions_read ON public.pay_fraud_actions
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_ledger_accounts_read ON public.pay_ledger_accounts
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());
CREATE POLICY pay_ledger_entries_read ON public.pay_ledger_entries
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin() OR public.pay_can_read_org(org_id));
CREATE POLICY pay_ledger_lines_read ON public.pay_ledger_lines
  FOR SELECT TO authenticated USING (public.pay_is_platform_admin());

-- ------------------------------------------------------------
-- Core RPCs
-- ------------------------------------------------------------

-- Claim or replay an idempotent operation. Returns the stored response when
-- the same key + fingerprint was already completed.
CREATE OR REPLACE FUNCTION public.pay_claim_operation(
  _key text, _operation text, _fingerprint text,
  _provider uuid DEFAULT NULL, _org uuid DEFAULT NULL, _actor uuid DEFAULT NULL,
  _lock_seconds integer DEFAULT 60
) RETURNS TABLE (op_id uuid, outcome text, response jsonb, payment_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.pay_operations%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.pay_operations o
   WHERE o.idempotency_key = _key AND o.operation = _operation FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.pay_operations(idempotency_key, operation, provider_id, org_id,
      actor_id, request_fingerprint, state, locked_until)
    VALUES (_key, _operation, _provider, _org, _actor, _fingerprint, 'in_flight',
            now() + make_interval(secs => _lock_seconds))
    RETURNING * INTO r;
    RETURN QUERY SELECT r.id, 'claimed'::text, NULL::jsonb, NULL::uuid;
    RETURN;
  END IF;

  IF r.request_fingerprint <> _fingerprint THEN
    RETURN QUERY SELECT r.id, 'conflict'::text, NULL::jsonb, r.payment_id;
    RETURN;
  END IF;

  IF r.state = 'completed' THEN
    RETURN QUERY SELECT r.id, 'replayed'::text, r.response, r.payment_id;
    RETURN;
  END IF;

  IF r.state = 'in_flight' AND r.locked_until IS NOT NULL AND r.locked_until > now() THEN
    RETURN QUERY SELECT r.id, 'in_flight'::text, NULL::jsonb, r.payment_id;
    RETURN;
  END IF;

  UPDATE public.pay_operations
     SET state = 'in_flight', attempt = attempt + 1,
         locked_until = now() + make_interval(secs => _lock_seconds)
   WHERE id = r.id;
  RETURN QUERY SELECT r.id, 'claimed'::text, NULL::jsonb, r.payment_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.pay_complete_operation(
  _op uuid, _state text, _response jsonb DEFAULT NULL,
  _error jsonb DEFAULT NULL, _payment uuid DEFAULT NULL, _provider_request_id text DEFAULT NULL
) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.pay_operations
     SET state = _state, response = COALESCE(_response, response), error = _error,
         payment_id = COALESCE(_payment, payment_id),
         provider_request_id = COALESCE(_provider_request_id, provider_request_id),
         locked_until = NULL,
         completed_at = CASE WHEN _state IN ('completed','failed') THEN now() ELSE NULL END
   WHERE id = _op;
$$;

-- Record a provider webhook event exactly once. Returns false when duplicate.
CREATE OR REPLACE FUNCTION public.pay_record_provider_event(
  _provider uuid, _external_id text, _event_type text, _payload jsonb,
  _headers jsonb, _signature_valid boolean, _signature_scheme text,
  _event_timestamp timestamptz DEFAULT NULL, _account uuid DEFAULT NULL,
  _api_version text DEFAULT NULL
) RETURNS TABLE (event_id uuid, is_new boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE eid uuid;
BEGIN
  INSERT INTO public.pay_provider_events(
    provider_id, provider_account_id, external_event_id, event_type, api_version,
    state, signature_valid, signature_scheme, event_timestamp, raw_payload, raw_headers)
  VALUES (_provider, _account, _external_id, _event_type, _api_version,
    CASE WHEN _signature_valid THEN 'verified'::public.pay_event_state ELSE 'rejected'::public.pay_event_state END,
    _signature_valid, _signature_scheme, _event_timestamp, _payload, _headers)
  ON CONFLICT (provider_id, external_event_id) DO NOTHING
  RETURNING id INTO eid;

  IF eid IS NULL THEN
    SELECT e.id INTO eid FROM public.pay_provider_events e
     WHERE e.provider_id = _provider AND e.external_event_id = _external_id;
    RETURN QUERY SELECT eid, false;
  ELSE
    RETURN QUERY SELECT eid, true;
  END IF;
END;
$$;

-- Claim pending provider events for the processing worker.
CREATE OR REPLACE FUNCTION public.pay_claim_provider_events(_limit integer DEFAULT 25)
RETURNS SETOF public.pay_provider_events
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  WITH c AS (
    SELECT id FROM public.pay_provider_events
     WHERE state IN ('verified','normalized','failed')
       AND (next_retry_at IS NULL OR next_retry_at <= now())
       AND attempts < 10
     ORDER BY received_at
     LIMIT _limit
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.pay_provider_events e
     SET attempts = e.attempts + 1,
         next_retry_at = now() + make_interval(secs => least(3600, power(2, e.attempts)::int * 30))
    FROM c WHERE e.id = c.id
  RETURNING e.*;
END;
$$;

-- Post an immutable balanced double-entry record. Rejects unbalanced input.
CREATE OR REPLACE FUNCTION public.pay_post_ledger_entry(
  _kind text, _currency text, _amount_minor bigint, _lines jsonb,
  _idempotency_key text, _org uuid DEFAULT NULL, _payment uuid DEFAULT NULL,
  _transaction uuid DEFAULT NULL, _refund uuid DEFAULT NULL,
  _settlement uuid DEFAULT NULL, _description text DEFAULT NULL,
  _effective_at timestamptz DEFAULT now(), _reverses uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  eid uuid; dr bigint := 0; cr bigint := 0; ln jsonb;
BEGIN
  SELECT id INTO eid FROM public.pay_ledger_entries WHERE idempotency_key = _idempotency_key;
  IF eid IS NOT NULL THEN RETURN eid; END IF;

  FOR ln IN SELECT * FROM jsonb_array_elements(_lines) LOOP
    IF (ln->>'side') = 'debit' THEN dr := dr + (ln->>'amount_minor')::bigint;
    ELSE cr := cr + (ln->>'amount_minor')::bigint; END IF;
  END LOOP;

  IF dr <> cr THEN
    RAISE EXCEPTION 'ledger_unbalanced: debits % <> credits %', dr, cr;
  END IF;
  IF dr = 0 THEN
    RAISE EXCEPTION 'ledger_empty: at least one balanced line pair is required';
  END IF;

  INSERT INTO public.pay_ledger_entries(
    org_id, kind, payment_id, transaction_id, refund_id, settlement_id,
    currency, amount_minor, description, effective_at, idempotency_key, reverses_entry_id)
  VALUES (_org, _kind, _payment, _transaction, _refund, _settlement,
    _currency, _amount_minor, _description, _effective_at, _idempotency_key, _reverses)
  RETURNING id INTO eid;

  INSERT INTO public.pay_ledger_lines(entry_id, account_code, side, amount_minor, currency, memo)
  SELECT eid, ln2->>'account_code', (ln2->>'side')::public.pay_ledger_side,
         (ln2->>'amount_minor')::bigint, COALESCE(ln2->>'currency', _currency), ln2->>'memo'
    FROM jsonb_array_elements(_lines) ln2;

  RETURN eid;
END;
$$;

REVOKE ALL ON FUNCTION public.pay_claim_operation(text,text,text,uuid,uuid,uuid,integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pay_complete_operation(uuid,text,jsonb,jsonb,uuid,text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pay_record_provider_event(uuid,text,text,jsonb,jsonb,boolean,text,timestamptz,uuid,text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pay_claim_provider_events(integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.pay_post_ledger_entry(text,text,bigint,jsonb,text,uuid,uuid,uuid,uuid,uuid,text,timestamptz,uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pay_claim_operation(text,text,text,uuid,uuid,uuid,integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.pay_complete_operation(uuid,text,jsonb,jsonb,uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pay_record_provider_event(uuid,text,text,jsonb,jsonb,boolean,text,timestamptz,uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pay_claim_provider_events(integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.pay_post_ledger_entry(text,text,bigint,jsonb,text,uuid,uuid,uuid,uuid,uuid,text,timestamptz,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.pay_can_read_org(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pay_is_platform_admin() TO authenticated, service_role;

-- ------------------------------------------------------------
-- Seed: provider catalog + chart of accounts
-- ------------------------------------------------------------
INSERT INTO public.pay_providers (kind, display_name, enabled, supports_authorize_capture,
  supports_subscriptions, supports_partial_refund, is_merchant_of_record, webhook_signature_scheme, capabilities)
VALUES
 ('stripe','Stripe', false, true,  true,  true,  false, 'stripe_v1_hmac_sha256',
  '{"payment_intents":true,"setup_intents":true,"checkout":true,"customer_portal":true,"usage_billing":true,"tax":true,"3ds":true}'::jsonb),
 ('paddle','Paddle', false, false, true,  true,  true,  'paddle_signature_h1',
  '{"transactions":true,"checkout":true,"tax":true,"merchant_of_record":true,"3ds":true}'::jsonb),
 ('paypal','PayPal', false, true,  true,  true,  false, 'paypal_certificate_verify',
  '{"orders":true,"capture":true,"subscriptions":true,"wallet":true}'::jsonb),
 ('manual','Manual / Offline', true, false, false, true, false, 'none',
  '{"offline":true}'::jsonb)
ON CONFLICT (kind) DO NOTHING;

INSERT INTO public.pay_ledger_accounts (code, name, type, normal_side) VALUES
 ('1000','Cash and settlement clearing','asset','debit'),
 ('1100','Accounts receivable','asset','debit'),
 ('1200','Provider settlement account','asset','debit'),
 ('2000','Refunds payable','liability','credit'),
 ('2100','Taxes payable','liability','credit'),
 ('2200','Deferred revenue','liability','credit'),
 ('2300','Customer credits','liability','credit'),
 ('4000','Revenue','revenue','credit'),
 ('4900','Revenue adjustments','revenue','debit'),
 ('5000','Payment processing fees','expense','debit'),
 ('5100','Currency conversion fees','expense','debit'),
 ('5200','Chargeback losses','expense','debit')
ON CONFLICT (code) DO NOTHING;

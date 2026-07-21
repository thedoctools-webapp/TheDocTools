
-- 1. tenant_cost_daily
CREATE TABLE public.tenant_cost_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  date date NOT NULL,
  ai_cost_usd numeric(12,4) NOT NULL DEFAULT 0,
  ai_tokens_in bigint NOT NULL DEFAULT 0,
  ai_tokens_out bigint NOT NULL DEFAULT 0,
  execution_cost_usd numeric(12,4) NOT NULL DEFAULT 0,
  execution_seconds numeric(14,2) NOT NULL DEFAULT 0,
  storage_cost_usd numeric(12,4) NOT NULL DEFAULT 0,
  storage_gb numeric(14,4) NOT NULL DEFAULT 0,
  total_usd numeric(12,4) NOT NULL DEFAULT 0,
  run_count integer NOT NULL DEFAULT 0,
  execution_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, date)
);
CREATE INDEX idx_tenant_cost_daily_date ON public.tenant_cost_daily(date DESC);
CREATE INDEX idx_tenant_cost_daily_tenant ON public.tenant_cost_daily(tenant_id, date DESC);
GRANT SELECT ON public.tenant_cost_daily TO authenticated;
GRANT ALL ON public.tenant_cost_daily TO service_role;
ALTER TABLE public.tenant_cost_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read cost rollups" ON public.tenant_cost_daily
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 2. finops_budgets
CREATE TABLE public.finops_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  name text NOT NULL,
  monthly_usd numeric(12,2) NOT NULL,
  alert_thresholds integer[] NOT NULL DEFAULT ARRAY[50, 80, 100],
  notify_emails text[] NOT NULL DEFAULT ARRAY[]::text[],
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finops_budgets TO authenticated;
GRANT ALL ON public.finops_budgets TO service_role;
ALTER TABLE public.finops_budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage budgets" ON public.finops_budgets
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. finops_budget_alerts
CREATE TABLE public.finops_budget_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_id uuid NOT NULL REFERENCES public.finops_budgets(id) ON DELETE CASCADE,
  tenant_id uuid,
  threshold_pct integer NOT NULL,
  period_month date NOT NULL,
  usd_spent numeric(12,4) NOT NULL,
  usd_budget numeric(12,2) NOT NULL,
  fired_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (budget_id, period_month, threshold_pct)
);
CREATE INDEX idx_finops_alerts_period ON public.finops_budget_alerts(period_month DESC);
GRANT SELECT ON public.finops_budget_alerts TO authenticated;
GRANT ALL ON public.finops_budget_alerts TO service_role;
ALTER TABLE public.finops_budget_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read alerts" ON public.finops_budget_alerts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 4. capacity_forecasts
CREATE TABLE public.capacity_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric text NOT NULL,
  tenant_id uuid,
  computed_at timestamptz NOT NULL DEFAULT now(),
  window_days integer NOT NULL,
  slope_per_day numeric(18,6) NOT NULL,
  intercept numeric(18,6) NOT NULL,
  projected_30d numeric(18,4) NOT NULL,
  projected_60d numeric(18,4) NOT NULL,
  projected_90d numeric(18,4) NOT NULL,
  notes text
);
CREATE INDEX idx_capacity_forecasts_metric ON public.capacity_forecasts(metric, computed_at DESC);
GRANT SELECT ON public.capacity_forecasts TO authenticated;
GRANT ALL ON public.capacity_forecasts TO service_role;
ALTER TABLE public.capacity_forecasts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read forecasts" ON public.capacity_forecasts
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- updated_at trigger for budgets
CREATE TRIGGER trg_finops_budgets_updated
  BEFORE UPDATE ON public.finops_budgets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Schedule daily rollup at 02:15 UTC via pg_cron + pg_net
DO $$
DECLARE
  supabase_url text := 'https://lwplvpprnsbsytdljmwu.supabase.co';
BEGIN
  PERFORM cron.unschedule('finops-rollup-daily') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'finops-rollup-daily'
  );
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'finops-rollup-daily',
  '15 2 * * *',
  $$
  SELECT net.http_post(
    url := 'https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/finops-rollup',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);

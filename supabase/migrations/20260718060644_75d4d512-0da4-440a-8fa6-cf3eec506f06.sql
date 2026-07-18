
-- Tenant budgets: per (tenant_id, tool_slug or NULL for global)
CREATE TABLE public.ai_tenant_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  tool_slug text,
  daily_credit_limit integer NOT NULL DEFAULT 1000,
  requests_per_minute integer NOT NULL DEFAULT 60,
  requests_per_hour integer NOT NULL DEFAULT 1000,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, tool_slug)
);
CREATE INDEX ai_tenant_budgets_tenant_idx ON public.ai_tenant_budgets(tenant_id);

GRANT SELECT ON public.ai_tenant_budgets TO authenticated;
GRANT ALL ON public.ai_tenant_budgets TO service_role;
ALTER TABLE public.ai_tenant_budgets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage tenant budgets"
  ON public.ai_tenant_budgets FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Members view their tenant budgets"
  ON public.ai_tenant_budgets FOR SELECT
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = ai_tenant_budgets.tenant_id
        AND wm.user_id = auth.uid()
    )
  );

CREATE TRIGGER ai_tenant_budgets_updated_at
  BEFORE UPDATE ON public.ai_tenant_budgets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Per-day usage tracker
CREATE TABLE public.ai_budget_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  tool_slug text NOT NULL DEFAULT '*',
  usage_date date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  credits_used integer NOT NULL DEFAULT 0,
  requests_count integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, tool_slug, usage_date)
);
CREATE INDEX ai_budget_usage_lookup_idx ON public.ai_budget_usage(tenant_id, usage_date DESC);

GRANT SELECT ON public.ai_budget_usage TO authenticated;
GRANT ALL ON public.ai_budget_usage TO service_role;
ALTER TABLE public.ai_budget_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view budget usage"
  ON public.ai_budget_usage FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Members view own tenant usage"
  ON public.ai_budget_usage FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = ai_budget_usage.tenant_id
        AND wm.user_id = auth.uid()
    )
  );

-- Budget check + increment (SECURITY DEFINER; service role calls it).
-- Returns JSONB: { allowed, reason, remaining, limit }
CREATE OR REPLACE FUNCTION public.check_and_consume_ai_budget(
  _tenant_id uuid,
  _tool_slug text,
  _credits integer DEFAULT 1
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  budget public.ai_tenant_budgets%ROWTYPE;
  today date := (now() AT TIME ZONE 'utc')::date;
  used integer := 0;
BEGIN
  IF _tenant_id IS NULL THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'no_tenant');
  END IF;

  -- Prefer tool-specific budget, fall back to tenant-wide (tool_slug IS NULL).
  SELECT * INTO budget FROM public.ai_tenant_budgets
   WHERE tenant_id = _tenant_id
     AND is_active = true
     AND (tool_slug = _tool_slug OR tool_slug IS NULL)
   ORDER BY (tool_slug = _tool_slug) DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'no_budget');
  END IF;

  SELECT COALESCE(credits_used, 0) INTO used
    FROM public.ai_budget_usage
   WHERE tenant_id = _tenant_id
     AND tool_slug = COALESCE(_tool_slug, '*')
     AND usage_date = today;

  IF used + _credits > budget.daily_credit_limit THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'daily_budget_exceeded',
      'limit', budget.daily_credit_limit,
      'used', used
    );
  END IF;

  INSERT INTO public.ai_budget_usage (tenant_id, tool_slug, usage_date, credits_used, requests_count)
  VALUES (_tenant_id, COALESCE(_tool_slug, '*'), today, _credits, 1)
  ON CONFLICT (tenant_id, tool_slug, usage_date) DO UPDATE
    SET credits_used = ai_budget_usage.credits_used + EXCLUDED.credits_used,
        requests_count = ai_budget_usage.requests_count + 1,
        updated_at = now();

  RETURN jsonb_build_object(
    'allowed', true,
    'limit', budget.daily_credit_limit,
    'used', used + _credits,
    'remaining', budget.daily_credit_limit - (used + _credits),
    'rpm', budget.requests_per_minute,
    'rph', budget.requests_per_hour
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_and_consume_ai_budget(uuid, text, integer) TO service_role;

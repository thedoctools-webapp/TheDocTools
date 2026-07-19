
CREATE TABLE public.ai_budget_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  tool_slug text NOT NULL DEFAULT '*',
  usage_date date NOT NULL,
  threshold_pct integer NOT NULL,
  credits_used integer NOT NULL,
  daily_credit_limit integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, tool_slug, usage_date, threshold_pct)
);
CREATE INDEX ai_budget_alerts_tenant_idx ON public.ai_budget_alerts(tenant_id, usage_date DESC);

GRANT SELECT ON public.ai_budget_alerts TO authenticated;
GRANT ALL ON public.ai_budget_alerts TO service_role;
ALTER TABLE public.ai_budget_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view all budget alerts"
  ON public.ai_budget_alerts FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Members view own tenant budget alerts"
  ON public.ai_budget_alerts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workspace_members wm
      WHERE wm.workspace_id = ai_budget_alerts.tenant_id
        AND wm.user_id = auth.uid()
    )
  );

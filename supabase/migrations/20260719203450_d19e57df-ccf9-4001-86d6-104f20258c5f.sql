
CREATE TABLE public.admin_alert_webhook_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id UUID NOT NULL REFERENCES public.admin_alert_webhooks(id) ON DELETE CASCADE,
  group_id UUID,
  service TEXT,
  kind TEXT NOT NULL,
  level TEXT NOT NULL,
  status TEXT NOT NULL,
  response_status INTEGER,
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.admin_alert_webhook_deliveries (webhook_id, created_at DESC);
CREATE INDEX ON public.admin_alert_webhook_deliveries (created_at DESC);

GRANT SELECT ON public.admin_alert_webhook_deliveries TO authenticated;
GRANT ALL ON public.admin_alert_webhook_deliveries TO service_role;

ALTER TABLE public.admin_alert_webhook_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view alert webhook deliveries"
ON public.admin_alert_webhook_deliveries
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));


CREATE TABLE public.admin_alert_webhooks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'slack' CHECK (kind IN ('slack','generic')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  min_level TEXT NOT NULL DEFAULT 'critical' CHECK (min_level IN ('error','critical')),
  secret_header TEXT,
  secret_value TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_alert_webhooks TO authenticated;
GRANT ALL ON public.admin_alert_webhooks TO service_role;
ALTER TABLE public.admin_alert_webhooks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage alert webhooks" ON public.admin_alert_webhooks
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER admin_alert_webhooks_updated_at
  BEFORE UPDATE ON public.admin_alert_webhooks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.content_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id text NOT NULL,
  level text NOT NULL CHECK (level IN ('warn','fail')),
  age_days integer NOT NULL,
  iso_week text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','ack','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tool_id, iso_week)
);

GRANT SELECT, UPDATE ON public.content_tickets TO authenticated;
GRANT ALL ON public.content_tickets TO service_role;

ALTER TABLE public.content_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins read content tickets" ON public.content_tickets
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "admins update content tickets" ON public.content_tickets
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER content_tickets_updated_at
  BEFORE UPDATE ON public.content_tickets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX content_tickets_status_idx ON public.content_tickets (status, created_at DESC);
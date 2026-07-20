
CREATE TABLE public.siem_push_connectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('splunk_hec','datadog','elastic')),
  endpoint_url text NOT NULL,
  auth_token_encrypted text NOT NULL,
  extra_headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  index_or_source text,
  active boolean NOT NULL DEFAULT true,
  last_cursor timestamptz NOT NULL DEFAULT now(),
  last_pushed_at timestamptz,
  last_error text,
  last_batch_size integer,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.siem_push_connectors TO authenticated;
GRANT ALL ON public.siem_push_connectors TO service_role;

ALTER TABLE public.siem_push_connectors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage siem push connectors"
  ON public.siem_push_connectors FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_siem_push_connectors_updated_at
  BEFORE UPDATE ON public.siem_push_connectors
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_siem_push_connectors_active ON public.siem_push_connectors(active) WHERE active;

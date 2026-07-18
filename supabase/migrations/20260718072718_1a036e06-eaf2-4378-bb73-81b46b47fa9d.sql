
CREATE TABLE public.ai_mcp_servers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NULL,
  url TEXT NOT NULL,
  auth_header_name TEXT NULL,
  auth_token TEXT NULL,
  allowed_tools TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ai_mcp_servers_slug_tenant_unique UNIQUE (tenant_id, slug)
);

GRANT SELECT ON public.ai_mcp_servers TO authenticated;
GRANT ALL ON public.ai_mcp_servers TO service_role;

ALTER TABLE public.ai_mcp_servers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage mcp servers"
  ON public.ai_mcp_servers
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Active servers visible to authenticated"
  ON public.ai_mcp_servers
  FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE TRIGGER update_ai_mcp_servers_updated_at
  BEFORE UPDATE ON public.ai_mcp_servers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX ai_mcp_servers_tenant_active_idx
  ON public.ai_mcp_servers (tenant_id, is_active);

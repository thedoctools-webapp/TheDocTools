
CREATE TABLE public.ai_routing_policies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NULL,
  tool_slug TEXT NULL,
  primary_model TEXT NOT NULL,
  fallback_models TEXT[] NOT NULL DEFAULT '{}',
  priority INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ai_routing_policies_lookup_idx
  ON public.ai_routing_policies (is_active, tenant_id, tool_slug, priority);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_routing_policies TO authenticated;
GRANT ALL ON public.ai_routing_policies TO service_role;

ALTER TABLE public.ai_routing_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage routing policies"
  ON public.ai_routing_policies FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_ai_routing_policies_updated_at
  BEFORE UPDATE ON public.ai_routing_policies
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.ai_routing_policies (tenant_id, tool_slug, primary_model, fallback_models, priority, notes)
VALUES (NULL, NULL, 'google/gemini-2.5-flash', ARRAY['google/gemini-2.5-flash-lite','openai/gpt-5-mini']::text[], 1000, 'Global default routing chain (Wave D seed)');

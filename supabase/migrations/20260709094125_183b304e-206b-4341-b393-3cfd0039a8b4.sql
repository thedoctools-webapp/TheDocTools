
CREATE TABLE IF NOT EXISTS public.pipelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  tags TEXT[] NOT NULL DEFAULT '{}',
  run_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pipeline_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pipeline_id UUID NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  position INT NOT NULL,
  tool_slug TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pipeline_id, position)
);

CREATE INDEX IF NOT EXISTS idx_pipelines_owner ON public.pipelines(owner_id);
CREATE INDEX IF NOT EXISTS idx_pipelines_public ON public.pipelines(is_public) WHERE is_public = true;
CREATE INDEX IF NOT EXISTS idx_pipeline_steps_pipeline ON public.pipeline_steps(pipeline_id, position);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pipelines TO authenticated;
GRANT SELECT ON public.pipelines TO anon;
GRANT ALL ON public.pipelines TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pipeline_steps TO authenticated;
GRANT SELECT ON public.pipeline_steps TO anon;
GRANT ALL ON public.pipeline_steps TO service_role;

ALTER TABLE public.pipelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners manage their pipelines" ON public.pipelines
  FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Public pipelines readable" ON public.pipelines
  FOR SELECT TO anon, authenticated
  USING (is_public = true);

CREATE POLICY "Owners manage steps" ON public.pipeline_steps
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.pipelines p WHERE p.id = pipeline_id AND p.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.pipelines p WHERE p.id = pipeline_id AND p.owner_id = auth.uid()));

CREATE POLICY "Public pipeline steps readable" ON public.pipeline_steps
  FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.pipelines p WHERE p.id = pipeline_id AND p.is_public = true));

CREATE TRIGGER pipelines_updated_at
  BEFORE UPDATE ON public.pipelines
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

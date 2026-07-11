ALTER TABLE public.ai_runs
  ADD COLUMN IF NOT EXISTS prompt_version_id uuid,
  ADD COLUMN IF NOT EXISTS workspace_id uuid,
  ADD COLUMN IF NOT EXISTS retain boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

CREATE TABLE public.ai_prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id uuid NOT NULL REFERENCES public.ai_prompts(id) ON DELETE CASCADE,
  version_no int NOT NULL,
  template text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (prompt_id, version_no)
);
GRANT SELECT, INSERT, UPDATE ON public.ai_prompt_versions TO authenticated;
GRANT ALL ON public.ai_prompt_versions TO service_role;
ALTER TABLE public.ai_prompt_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_prompt_versions read" ON public.ai_prompt_versions FOR SELECT TO authenticated USING (true);
CREATE POLICY "ai_prompt_versions admin write" ON public.ai_prompt_versions FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "ai_prompt_versions admin update" ON public.ai_prompt_versions FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX ai_prompt_versions_prompt_pub_idx ON public.ai_prompt_versions(prompt_id, is_published, version_no DESC);

CREATE OR REPLACE FUNCTION public.enforce_prompt_version_immutability() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.is_published = true AND (
    NEW.template IS DISTINCT FROM OLD.template OR
    NEW.variables IS DISTINCT FROM OLD.variables OR
    NEW.version_no IS DISTINCT FROM OLD.version_no
  ) THEN
    RAISE EXCEPTION 'published prompt versions are immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_ai_prompt_versions_immut BEFORE UPDATE ON public.ai_prompt_versions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_prompt_version_immutability();

CREATE TABLE public.ai_run_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.ai_runs(id) ON DELETE CASCADE,
  kind text NOT NULL,
  content jsonb,
  storage_ref text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.ai_run_artifacts TO authenticated;
GRANT ALL ON public.ai_run_artifacts TO service_role;
ALTER TABLE public.ai_run_artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_run_artifacts owner read" ON public.ai_run_artifacts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_runs r WHERE r.id = run_id
    AND (r.user_id = auth.uid()
      OR public.has_role(auth.uid(),'admin')
      OR public.has_role(auth.uid(),'super_admin'))));
CREATE POLICY "ai_run_artifacts owner write" ON public.ai_run_artifacts FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.ai_runs r WHERE r.id = run_id AND r.user_id = auth.uid()));
CREATE POLICY "ai_run_artifacts owner delete" ON public.ai_run_artifacts FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.ai_runs r WHERE r.id = run_id AND r.user_id = auth.uid()));
CREATE INDEX ai_run_artifacts_run_idx ON public.ai_run_artifacts(run_id);
CREATE INDEX ai_run_artifacts_expires_idx ON public.ai_run_artifacts(expires_at);

CREATE TABLE public.ai_eval_datasets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_eval_datasets TO authenticated;
GRANT ALL ON public.ai_eval_datasets TO service_role;
ALTER TABLE public.ai_eval_datasets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_eval_datasets admin all" ON public.ai_eval_datasets FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_ai_eval_datasets_updated_at BEFORE UPDATE ON public.ai_eval_datasets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.ai_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_version_id uuid NOT NULL REFERENCES public.ai_prompt_versions(id) ON DELETE CASCADE,
  dataset_id uuid NOT NULL REFERENCES public.ai_eval_datasets(id) ON DELETE CASCADE,
  score numeric(6,4),
  breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
GRANT SELECT, INSERT, UPDATE ON public.ai_evaluations TO authenticated;
GRANT ALL ON public.ai_evaluations TO service_role;
ALTER TABLE public.ai_evaluations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_evaluations admin all" ON public.ai_evaluations FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX ai_evaluations_prompt_version_idx ON public.ai_evaluations(prompt_version_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_runs_workspace_created_idx ON public.ai_runs(workspace_id, created_at DESC) WHERE workspace_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ai_runs_prompt_version_idx ON public.ai_runs(prompt_version_id) WHERE prompt_version_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.ai_prompt_experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  prompt_slug text NOT NULL,
  tenant_id uuid,
  variant_a_version integer NOT NULL,
  variant_b_version integer NOT NULL,
  split_percent integer NOT NULL DEFAULT 50 CHECK (split_percent BETWEEN 0 AND 100),
  is_active boolean NOT NULL DEFAULT false,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_prompt_experiments_slug_active
  ON public.ai_prompt_experiments (prompt_slug, is_active);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_prompt_experiments TO authenticated;
GRANT ALL ON public.ai_prompt_experiments TO service_role;
ALTER TABLE public.ai_prompt_experiments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ai_prompt_experiments_admin_all"
  ON public.ai_prompt_experiments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "ai_prompt_experiments_read_active"
  ON public.ai_prompt_experiments FOR SELECT TO authenticated
  USING (is_active = true);
CREATE OR REPLACE FUNCTION public._touch_ai_prompt_experiments()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_touch_ai_prompt_experiments ON public.ai_prompt_experiments;
CREATE TRIGGER trg_touch_ai_prompt_experiments
  BEFORE UPDATE ON public.ai_prompt_experiments
  FOR EACH ROW EXECUTE FUNCTION public._touch_ai_prompt_experiments();
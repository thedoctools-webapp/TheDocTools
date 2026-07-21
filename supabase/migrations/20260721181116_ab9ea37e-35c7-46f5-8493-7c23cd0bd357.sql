
CREATE TABLE IF NOT EXISTS public.developer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  legal_name text NOT NULL,
  display_name text NOT NULL,
  country text NOT NULL,
  website text,
  portfolio_url text,
  categories text[] NOT NULL DEFAULT '{}',
  motivation text NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);
CREATE INDEX IF NOT EXISTS idx_dev_apps_status ON public.developer_applications(status, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_applications TO authenticated;
GRANT ALL ON public.developer_applications TO service_role;
ALTER TABLE public.developer_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dev app self read" ON public.developer_applications FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE POLICY "dev app self write" ON public.developer_applications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "dev app self update pending" ON public.developer_applications FOR UPDATE TO authenticated
  USING (
    (user_id = auth.uid() AND status IN ('submitted','changes_requested'))
    OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)
  )
  WITH CHECK (
    (user_id = auth.uid())
    OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)
  );
CREATE TRIGGER trg_dev_apps_updated BEFORE UPDATE ON public.developer_applications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.developer_payout_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  label text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payout_methods_dev ON public.developer_payout_methods(developer_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_payout_methods TO authenticated;
GRANT ALL ON public.developer_payout_methods TO service_role;
ALTER TABLE public.developer_payout_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payout methods self" ON public.developer_payout_methods FOR ALL TO authenticated
  USING (developer_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role))
  WITH CHECK (developer_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role));
CREATE TRIGGER trg_payout_methods_updated BEFORE UPDATE ON public.developer_payout_methods
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.approve_developer_application(p_app_id uuid, p_notes text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role)) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  SELECT user_id INTO v_uid FROM public.developer_applications WHERE id = p_app_id;
  IF v_uid IS NULL THEN RAISE EXCEPTION 'application not found'; END IF;
  UPDATE public.developer_applications
    SET status='approved', reviewer_id=auth.uid(), reviewer_notes=p_notes, reviewed_at=now()
    WHERE id = p_app_id;
  INSERT INTO public.user_roles (user_id, role) VALUES (v_uid, 'developer'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
END $$;
GRANT EXECUTE ON FUNCTION public.approve_developer_application(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_developer_application(p_app_id uuid, p_notes text DEFAULT NULL, p_status text DEFAULT 'rejected')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'super_admin'::app_role) OR has_role(auth.uid(),'moderator'::app_role)) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  IF p_status NOT IN ('rejected','changes_requested') THEN
    RAISE EXCEPTION 'invalid status';
  END IF;
  UPDATE public.developer_applications
    SET status=p_status, reviewer_id=auth.uid(), reviewer_notes=p_notes, reviewed_at=now()
    WHERE id = p_app_id;
END $$;
GRANT EXECUTE ON FUNCTION public.reject_developer_application(uuid, text, text) TO authenticated;

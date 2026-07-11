ALTER TABLE public.feature_flags
  ADD COLUMN IF NOT EXISTS rollout_strategy jsonb NOT NULL DEFAULT '{"type":"boolean"}'::jsonb,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

CREATE TABLE public.platform_config_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  before jsonb,
  after jsonb,
  actor_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.platform_config_audit_log TO authenticated;
GRANT ALL ON public.platform_config_audit_log TO service_role;
ALTER TABLE public.platform_config_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "platform_config_audit_log admin read" ON public.platform_config_audit_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX platform_config_audit_log_entity_idx ON public.platform_config_audit_log(entity_type, entity_id, created_at DESC);
CREATE INDEX platform_config_audit_log_actor_idx ON public.platform_config_audit_log(actor_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.evaluate_flag(_key text, _user_id uuid DEFAULT NULL, _workspace_id uuid DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  flag_row public.feature_flags%ROWTYPE;
  strat jsonb;
  strat_type text;
  bucket int;
  salt text;
  pct int;
BEGIN
  SELECT * INTO flag_row FROM public.feature_flags
   WHERE key = _key AND deleted_at IS NULL LIMIT 1;
  IF NOT FOUND THEN RETURN false; END IF;

  IF _user_id IS NOT NULL THEN
    SELECT to_jsonb(fo.value) INTO strat
      FROM public.feature_flag_overrides fo
     WHERE fo.flag_key = _key AND fo.user_id = _user_id LIMIT 1;
    IF strat IS NOT NULL THEN
      RETURN (strat)::boolean;
    END IF;
  END IF;
  IF _workspace_id IS NOT NULL THEN
    SELECT to_jsonb(fo.value) INTO strat
      FROM public.feature_flag_overrides fo
     WHERE fo.flag_key = _key AND fo.workspace_id = _workspace_id LIMIT 1;
    IF strat IS NOT NULL THEN
      RETURN (strat)::boolean;
    END IF;
  END IF;

  strat := flag_row.rollout_strategy;
  strat_type := coalesce(strat->>'type', 'boolean');

  IF strat_type = 'kill_switch' THEN
    RETURN coalesce((strat->>'value')::boolean, false);
  ELSIF strat_type = 'boolean' THEN
    RETURN coalesce((strat->>'value')::boolean, false);
  ELSIF strat_type = 'percentage' THEN
    pct := coalesce((strat->>'value')::int, 0);
    IF _user_id IS NULL THEN RETURN false; END IF;
    salt := coalesce(strat->>'salt', _key);
    bucket := abs(hashtext(_user_id::text || ':' || salt)) % 100;
    RETURN bucket < pct;
  ELSIF strat_type = 'cohort' THEN
    RETURN false;
  END IF;
  RETURN false;
END $$;
GRANT EXECUTE ON FUNCTION public.evaluate_flag(text, uuid, uuid) TO anon, authenticated, service_role;
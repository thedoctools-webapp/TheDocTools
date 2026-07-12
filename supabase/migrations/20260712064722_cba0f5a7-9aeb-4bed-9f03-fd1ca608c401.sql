-- =========================================================
-- Tool Platform Hardening
-- =========================================================

-- 1) tool_versions: lifecycle + immutability
ALTER TABLE public.tool_versions
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS released_at timestamptz,
  ADD COLUMN IF NOT EXISTS deprecated_at timestamptz;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tool_versions_tool_version_unique'
  ) THEN
    ALTER TABLE public.tool_versions
      ADD CONSTRAINT tool_versions_tool_version_unique UNIQUE (tool_id, version);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.enforce_tool_version_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF OLD.is_published = true AND (
    NEW.version    IS DISTINCT FROM OLD.version    OR
    NEW.changelog  IS DISTINCT FROM OLD.changelog  OR
    NEW.tool_id    IS DISTINCT FROM OLD.tool_id
  ) THEN
    RAISE EXCEPTION 'published tool versions are immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_enforce_tool_version_immutability ON public.tool_versions;
CREATE TRIGGER trg_enforce_tool_version_immutability
  BEFORE UPDATE ON public.tool_versions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_tool_version_immutability();

-- 2) tool_ratings: moderation state
ALTER TABLE public.tool_ratings
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS moderated_at timestamptz;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tool_ratings_status_check'
  ) THEN
    ALTER TABLE public.tool_ratings
      ADD CONSTRAINT tool_ratings_status_check
      CHECK (status IN ('pending','approved','hidden','flagged'));
  END IF;
END $$;

-- Replace the owners/moderators read policy with a public-read-when-approved variant
DROP POLICY IF EXISTS "Owners and moderators view ratings" ON public.tool_ratings;
CREATE POLICY "Public reads approved ratings"
  ON public.tool_ratings
  FOR SELECT
  TO public
  USING (
    status = 'approved'
    OR auth.uid() = user_id
    OR public.has_role(auth.uid(), 'moderator'::app_role)
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'super_admin'::app_role)
  );

-- 3) rollup function for tool_usage_daily
CREATE OR REPLACE FUNCTION public.rollup_tool_usage_daily(
  target_day date DEFAULT ((now() AT TIME ZONE 'utc')::date)
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  INSERT INTO public.tool_usage_daily (tool_name, day, usage_count, unique_users, updated_at)
  SELECT tool_name,
         target_day,
         count(*),
         count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL),
         now()
  FROM public.tool_usage
  WHERE created_at >= target_day
    AND created_at <  target_day + 1
  GROUP BY tool_name
  ON CONFLICT (tool_name, day) DO UPDATE
    SET usage_count  = EXCLUDED.usage_count,
        unique_users = EXCLUDED.unique_users,
        updated_at   = now();
END $fn$;

-- Ensure the ON CONFLICT target exists
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tool_usage_daily_tool_day_unique'
  ) THEN
    ALTER TABLE public.tool_usage_daily
      ADD CONSTRAINT tool_usage_daily_tool_day_unique UNIQUE (tool_name, day);
  END IF;
END $$;

-- 4) Performance index for tool_usage
CREATE INDEX IF NOT EXISTS tool_usage_tool_name_created_at_idx
  ON public.tool_usage (tool_name, created_at DESC);

-- 5) tools audit-log trigger
CREATE OR REPLACE FUNCTION public.audit_tools_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_op text := TG_OP;
  v_diff jsonb;
  v_entity_id uuid;
BEGIN
  IF v_op = 'DELETE' THEN
    v_diff := jsonb_build_object('old', to_jsonb(OLD));
    v_entity_id := OLD.id;
  ELSIF v_op = 'UPDATE' THEN
    v_diff := jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW));
    v_entity_id := NEW.id;
  ELSE
    v_diff := jsonb_build_object('new', to_jsonb(NEW));
    v_entity_id := NEW.id;
  END IF;

  INSERT INTO public.tools_audit_log (actor_id, action, entity_id, diff)
  VALUES (auth.uid(), lower(v_op), v_entity_id::text, v_diff);

  RETURN COALESCE(NEW, OLD);
END $fn$;

-- Only wire the trigger if tools_audit_log has the expected columns
DO $$
DECLARE
  has_action  boolean;
  has_entity  boolean;
  has_actor   boolean;
  has_diff    boolean;
BEGIN
  SELECT
    bool_or(column_name='action'),
    bool_or(column_name='entity_id'),
    bool_or(column_name='actor_id'),
    bool_or(column_name='diff')
  INTO has_action, has_entity, has_actor, has_diff
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='tools_audit_log';

  IF has_action AND has_entity AND has_actor AND has_diff THEN
    EXECUTE 'DROP TRIGGER IF EXISTS trg_audit_tools_change ON public.tools';
    EXECUTE 'CREATE TRIGGER trg_audit_tools_change
             AFTER INSERT OR UPDATE OR DELETE ON public.tools
             FOR EACH ROW EXECUTE FUNCTION public.audit_tools_change()';
  END IF;
END $$;

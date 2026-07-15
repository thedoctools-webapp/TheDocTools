
-- Add seats column to subscriptions
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS seats integer NOT NULL DEFAULT 5;

-- Helper: count active/pending members for workspace
CREATE OR REPLACE FUNCTION public.workspace_seat_usage(_workspace_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int FROM public.workspace_members
  WHERE workspace_id = _workspace_id
    AND status IN ('active','pending');
$$;

-- Helper: get seat limit for workspace (from active subscription; defaults to 5)
CREATE OR REPLACE FUNCTION public.workspace_seat_limit(_workspace_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT seats FROM public.subscriptions
      WHERE workspace_id = _workspace_id
        AND status IN ('active','trialing')
      ORDER BY created_at DESC LIMIT 1),
    5
  );
$$;

-- Trigger: enforce seat limit on invite/insert
CREATE OR REPLACE FUNCTION public.enforce_workspace_seat_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  used int;
  cap int;
BEGIN
  IF NEW.status NOT IN ('active','pending') THEN
    RETURN NEW;
  END IF;
  SELECT public.workspace_seat_usage(NEW.workspace_id) INTO used;
  SELECT public.workspace_seat_limit(NEW.workspace_id) INTO cap;
  IF used >= cap THEN
    RAISE EXCEPTION 'seat_limit_reached: workspace has % of % seats in use', used, cap
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_workspace_seat_limit ON public.workspace_members;
CREATE TRIGGER trg_enforce_workspace_seat_limit
  BEFORE INSERT ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_workspace_seat_limit();

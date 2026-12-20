CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.can_inspect_user(_user_id) AND EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  ) AND NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND suspended_at IS NOT NULL
  )
$function$;

DO $$
DECLARE u uuid; before_ok boolean; during_ok boolean; after_ok boolean;
BEGIN
  SELECT ur.user_id INTO u FROM public.user_roles ur JOIN public.profiles p ON p.id = ur.user_id
   WHERE ur.role = 'admin' AND p.suspended_at IS NULL LIMIT 1;
  IF u IS NULL THEN RAISE EXCEPTION 'selftest: no admin to test with'; END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  before_ok := public.has_role(u, 'admin');
  BEGIN
    UPDATE public.profiles SET suspended_at = now() WHERE id = u;
    during_ok := public.has_role(u, 'admin');
    RAISE EXCEPTION 'undo';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'undo' THEN RAISE; END IF;
  END;
  after_ok := public.has_role(u, 'admin');
  PERFORM set_config('request.jwt.claims', '', true);
  IF before_ok IS NOT TRUE OR during_ok IS NOT FALSE OR after_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'selftest failed: before=% during=% after=%', before_ok, during_ok, after_ok;
  END IF;
END $$;
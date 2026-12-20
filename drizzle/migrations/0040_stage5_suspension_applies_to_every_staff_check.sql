CREATE OR REPLACE FUNCTION public.can_inspect_user(_target uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce(_target = auth.uid(), false)
      OR coalesce(auth.role(), 'service_role') NOT IN ('authenticated', 'anon')
      OR (EXISTS (SELECT 1 FROM public.user_roles ur
                 WHERE ur.user_id = auth.uid() AND ur.role IN ('admin'::public.app_role, 'super_admin'::public.app_role))
          AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.suspended_at IS NOT NULL));
$function$;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _slug text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _staff CONSTANT text[] := ARRAY[
    'admin.access','users.view','users.manage','roles.assign','permissions.manage',
    'tools.manage','categories.manage','content.edit','content.review','content.publish',
    'personas.manage','media.manage','blog.publish','blog.moderate','seo.manage',
    'analytics.view','audit.view','system.view','billing.manage','settings.manage',
    'flags.manage','compliance.manage','support.tickets','growth.view','email.manage',
    'ai.manage','docs.manage'
  ];
BEGIN
  IF NOT public.can_inspect_user(_user_id) THEN
    RETURN false;
  END IF;

  IF _slug = ANY(_staff) AND NOT public.session_is_aal2() THEN
    RETURN false;
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.suspended_at IS NOT NULL) THEN
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role::text
    WHERE ur.user_id = _user_id
      AND rp.permission_slug = _slug
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.authz_has_permission(_user uuid, _perm text, _resource jsonb DEFAULT '{}'::jsonb, _ctx jsonb DEFAULT '{}'::jsonb)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user AND p.suspended_at IS NOT NULL)
  AND EXISTS (
    SELECT 1 FROM public.authz_effective_permissions ep
    WHERE ep.principal_id = _user
      AND (
        ep.permission_key = _perm OR ep.permission_key = '*'
        OR ep.permission_key = split_part(_perm,'.',1) || '.*'
        OR ep.permission_key = '*.' || split_part(_perm,'.',2)
      )
      AND (
        ep.scope_type = 'global'
        OR ep.scope_id::text = COALESCE(_resource->>'org_id', _resource->>'scope_id', _ctx->>'org_id')
      )
  );
$function$;

DO $$
DECLARE u uuid; other uuid := gen_random_uuid();
  b1 boolean; d1 boolean; a1 boolean; d2 boolean; d3 boolean; self_ok boolean;
BEGIN
  SELECT ur.user_id INTO u FROM public.user_roles ur JOIN public.profiles p ON p.id = ur.user_id
   WHERE ur.role = 'admin' AND p.suspended_at IS NULL LIMIT 1;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  b1 := public.can_inspect_user(other);
  BEGIN
    UPDATE public.profiles SET suspended_at = now() WHERE id = u;
    d1 := public.can_inspect_user(other);
    self_ok := public.can_inspect_user(u);
    d2 := public.has_permission(u, 'admin.access');
    d3 := public.authz_has_permission(u, 'anything.read');
    RAISE EXCEPTION 'undo';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'undo' THEN RAISE; END IF;
  END;
  a1 := public.can_inspect_user(other);
  PERFORM set_config('request.jwt.claims', '', true);
  IF b1 IS NOT TRUE OR d1 IS NOT FALSE OR a1 IS NOT TRUE OR d2 IS NOT FALSE OR d3 IS NOT FALSE OR self_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'selftest failed: b1=% d1=% a1=% d2=% d3=% self=%', b1, d1, a1, d2, d3, self_ok;
  END IF;
END $$;
-- Phase 3 | Server-side second-factor enforcement.
-- Staff permission keys only resolve true when the caller's session has
-- actually passed a second factor (aal2). A single-factor session is refused by
-- the data layer itself, not just by the UI. Requests with no JWT (service
-- role, database jobs) are unaffected.
CREATE OR REPLACE FUNCTION public.session_is_aal2()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal',
    'aal2'
  ) = 'aal2';
$$;
GRANT EXECUTE ON FUNCTION public.session_is_aal2() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _slug text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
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
  IF _slug = ANY(_staff) AND NOT public.session_is_aal2() THEN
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
$$;
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO anon, authenticated, service_role;


GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon;
NOTIFY pgrst, 'reload schema';

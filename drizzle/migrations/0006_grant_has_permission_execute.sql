-- RLS policies call has_permission as the requesting role, so anon and
-- authenticated need EXECUTE or every policy evaluation fails with 42501.
GRANT EXECUTE ON FUNCTION public.has_permission(uuid, text) TO anon, authenticated;

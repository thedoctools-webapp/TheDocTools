
ALTER VIEW public.tenants_public SET (security_invoker = true);
-- ensure grants remain
GRANT SELECT ON public.tenants_public TO anon, authenticated;

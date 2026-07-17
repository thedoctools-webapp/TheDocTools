
-- Allow anonymous tenant resolution for white-label domains
DROP POLICY IF EXISTS "Public views active tenants" ON public.tenants;
CREATE POLICY "Public views active tenants" ON public.tenants
  FOR SELECT
  USING (status = 'active');

GRANT SELECT ON public.tenants TO anon;
GRANT SELECT ON public.tenant_domains TO anon;

-- Public read of theme for verified-domain tenants (needed so white-label shell can render pre-auth)
DROP POLICY IF EXISTS "Public views verified tenant themes" ON public.tenant_themes;
CREATE POLICY "Public views verified tenant themes" ON public.tenant_themes
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tenant_domains d
      WHERE d.tenant_id = tenant_themes.tenant_id AND d.is_verified = true
    )
  );

GRANT SELECT ON public.tenant_themes TO anon;

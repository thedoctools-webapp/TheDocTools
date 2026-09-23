-- The permission matrix is reference data, not a secret. Every signed-in user
-- must be able to read it, otherwise the dashboard cannot work out what to show
-- them and non-admin staff (editors, SEO, support) get an empty sidebar.
-- Writing to it stays admin-only through the existing ALL policies.
CREATE POLICY "Signed-in users read the permission catalogue"
  ON public.permissions
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Signed-in users read the role matrix"
  ON public.role_permissions
  FOR SELECT
  TO authenticated
  USING (true);

GRANT SELECT ON public.permissions TO authenticated;
GRANT SELECT ON public.role_permissions TO authenticated;

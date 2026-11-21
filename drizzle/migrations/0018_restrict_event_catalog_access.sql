REVOKE ALL PRIVILEGES ON TABLE public.event_catalog FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_catalog TO authenticated;
GRANT ALL ON TABLE public.event_catalog TO service_role;
ALTER TABLE public.event_catalog ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS event_catalog_read ON public.event_catalog;
DROP POLICY IF EXISTS event_catalog_admin_write ON public.event_catalog;
CREATE POLICY "Administrators manage internal event catalog" ON public.event_catalog
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));
REVOKE ALL PRIVILEGES ON TABLE public.roadmap_items FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roadmap_items TO authenticated;
GRANT ALL ON TABLE public.roadmap_items TO service_role;
ALTER TABLE public.roadmap_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "roadmap public read" ON public.roadmap_items;
DROP POLICY IF EXISTS "roadmap admin manage" ON public.roadmap_items;
CREATE POLICY "Administrators manage roadmap items" ON public.roadmap_items
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));
REVOKE ALL PRIVILEGES ON TABLE public.file_lifecycle_rules FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.permissions FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.track_property_defs FROM anon;
REVOKE ALL PRIVILEGES ON TABLE public.wh_event_defs FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.file_lifecycle_rules TO authenticated;
GRANT ALL ON TABLE public.file_lifecycle_rules TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.permissions TO authenticated;
GRANT ALL ON TABLE public.permissions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.track_property_defs TO authenticated;
GRANT ALL ON TABLE public.track_property_defs TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.wh_event_defs TO authenticated;
GRANT ALL ON TABLE public.wh_event_defs TO service_role;

ALTER TABLE public.file_lifecycle_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.track_property_defs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wh_event_defs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lifecycle_read_all ON public.file_lifecycle_rules;
DROP POLICY IF EXISTS lifecycle_admin_manage ON public.file_lifecycle_rules;
CREATE POLICY lifecycle_admin_manage ON public.file_lifecycle_rules
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "Signed-in users read the permission catalogue" ON public.permissions;
DROP POLICY IF EXISTS "Admins manage permissions catalog" ON public.permissions;
CREATE POLICY "Permission managers access catalogue" ON public.permissions
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'permissions.manage'))
  WITH CHECK (public.has_permission(auth.uid(), 'permissions.manage'));

DROP POLICY IF EXISTS "property defs readable" ON public.track_property_defs;
DROP POLICY IF EXISTS "admins manage property defs" ON public.track_property_defs;
CREATE POLICY "Property administrators manage definitions" ON public.track_property_defs
  FOR ALL TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));

DROP POLICY IF EXISTS "registry readable" ON public.wh_event_defs;
DROP POLICY IF EXISTS "admins manage registry" ON public.wh_event_defs;
CREATE POLICY "Signed-in users read webhook event definitions" ON public.wh_event_defs
  FOR SELECT TO authenticated
  USING (true);
CREATE POLICY "Administrators add webhook event definitions" ON public.wh_event_defs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));
CREATE POLICY "Administrators update webhook event definitions" ON public.wh_event_defs
  FOR UPDATE TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'))
  WITH CHECK (public.has_permission(auth.uid(), 'admin.access'));
CREATE POLICY "Administrators delete webhook event definitions" ON public.wh_event_defs
  FOR DELETE TO authenticated
  USING (public.has_permission(auth.uid(), 'admin.access'));
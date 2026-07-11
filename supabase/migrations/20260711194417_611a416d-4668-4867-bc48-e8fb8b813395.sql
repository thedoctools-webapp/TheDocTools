CREATE TABLE IF NOT EXISTS public.media_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES public.media_folders(id) ON DELETE SET NULL,
  slug text NOT NULL,
  name text NOT NULL,
  created_by uuid,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, slug)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_folders TO authenticated;
GRANT ALL ON public.media_folders TO service_role;
ALTER TABLE public.media_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_folders editor all" ON public.media_folders FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));
CREATE TRIGGER trg_media_folders_updated_at BEFORE UPDATE ON public.media_folders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checksum text NOT NULL,
  bucket text NOT NULL CHECK (bucket IN ('media','project-files','avatars')),
  storage_path text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('image','video','audio','document','other')),
  mime text NOT NULL,
  size_bytes bigint NOT NULL,
  width int,
  height int,
  duration_seconds numeric(10,3),
  alt_text text,
  title text,
  folder_id uuid REFERENCES public.media_folders(id) ON DELETE SET NULL,
  processing_status text NOT NULL DEFAULT 'ready' CHECK (processing_status IN ('pending','processing','ready','failed')),
  processing_error text,
  uploaded_by uuid,
  deleted_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, checksum)
);
GRANT SELECT ON public.media_assets TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.media_assets TO authenticated;
GRANT ALL ON public.media_assets TO service_role;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_assets public read" ON public.media_assets FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "media_assets editor write" ON public.media_assets FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "media_assets editor update" ON public.media_assets FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));
CREATE POLICY "media_assets admin delete" ON public.media_assets FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE TRIGGER trg_media_assets_updated_at BEFORE UPDATE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX IF NOT EXISTS media_assets_folder_idx ON public.media_assets(folder_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS media_assets_kind_idx ON public.media_assets(kind) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS media_assets_uploaded_by_idx ON public.media_assets(uploaded_by, created_at DESC);

CREATE TABLE IF NOT EXISTS public.media_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  variant_kind text NOT NULL CHECK (variant_kind IN ('original','thumb','small','medium','large','webp','avif','blur')),
  cdn_url text NOT NULL,
  mime text NOT NULL,
  width int,
  height int,
  size_bytes bigint,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asset_id, variant_kind)
);
GRANT SELECT ON public.media_variants TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.media_variants TO authenticated;
GRANT ALL ON public.media_variants TO service_role;
ALTER TABLE public.media_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_variants read" ON public.media_variants FOR SELECT USING (true);
CREATE POLICY "media_variants editor write" ON public.media_variants FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));

CREATE TABLE IF NOT EXISTS public.media_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.media_tags TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.media_tags TO authenticated;
GRANT ALL ON public.media_tags TO service_role;
ALTER TABLE public.media_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_tags read" ON public.media_tags FOR SELECT USING (true);
CREATE POLICY "media_tags editor write" ON public.media_tags FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));

CREATE TABLE IF NOT EXISTS public.media_asset_tags (
  asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.media_tags(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (asset_id, tag_id)
);
GRANT SELECT ON public.media_asset_tags TO anon, authenticated;
GRANT INSERT, DELETE ON public.media_asset_tags TO authenticated;
GRANT ALL ON public.media_asset_tags TO service_role;
ALTER TABLE public.media_asset_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_asset_tags read" ON public.media_asset_tags FOR SELECT USING (true);
CREATE POLICY "media_asset_tags editor write" ON public.media_asset_tags FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin') OR public.has_role(auth.uid(),'moderator'));

CREATE TABLE IF NOT EXISTS public.media_assets_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('insert','update','delete')),
  before jsonb,
  after jsonb,
  actor_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.media_assets_audit_log TO authenticated;
GRANT ALL ON public.media_assets_audit_log TO service_role;
ALTER TABLE public.media_assets_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "media_assets_audit_log admin read" ON public.media_assets_audit_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE POLICY "media_assets_audit_log insert" ON public.media_assets_audit_log FOR INSERT TO authenticated WITH CHECK (true);
CREATE INDEX IF NOT EXISTS media_assets_audit_log_entity_idx ON public.media_assets_audit_log(entity_id, created_at DESC);
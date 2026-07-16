
-- =========================================================================
-- ENUM TYPES
-- =========================================================================
CREATE TYPE public.file_status AS ENUM ('uploading','active','quarantined','archived','deleted');
CREATE TYPE public.file_visibility AS ENUM ('private','workspace','public','shared');
CREATE TYPE public.file_virus_status AS ENUM ('pending','clean','infected','error','skipped');
CREATE TYPE public.file_permission_role AS ENUM ('owner','editor','viewer','commenter');
CREATE TYPE public.file_principal_type AS ENUM ('user','workspace','team','role','public');

-- =========================================================================
-- FOLDERS
-- =========================================================================
CREATE TABLE public.file_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID,
  parent_id UUID REFERENCES public.file_folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  is_system BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id, parent_id, name)
);
CREATE INDEX idx_file_folders_owner ON public.file_folders(owner_id);
CREATE INDEX idx_file_folders_parent ON public.file_folders(parent_id);
CREATE INDEX idx_file_folders_workspace ON public.file_folders(workspace_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_folders TO authenticated;
GRANT ALL ON public.file_folders TO service_role;
ALTER TABLE public.file_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "folders_owner_all" ON public.file_folders FOR ALL
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- Closure table for O(1) subtree lookups
CREATE TABLE public.file_folder_closure (
  ancestor_id UUID NOT NULL REFERENCES public.file_folders(id) ON DELETE CASCADE,
  descendant_id UUID NOT NULL REFERENCES public.file_folders(id) ON DELETE CASCADE,
  depth INT NOT NULL,
  PRIMARY KEY (ancestor_id, descendant_id)
);
CREATE INDEX idx_folder_closure_desc ON public.file_folder_closure(descendant_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_folder_closure TO authenticated;
GRANT ALL ON public.file_folder_closure TO service_role;
ALTER TABLE public.file_folder_closure ENABLE ROW LEVEL SECURITY;
CREATE POLICY "folder_closure_via_folder" ON public.file_folder_closure FOR ALL
  USING (EXISTS (SELECT 1 FROM public.file_folders f WHERE f.id = descendant_id AND f.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.file_folders f WHERE f.id = descendant_id AND f.owner_id = auth.uid()));

-- =========================================================================
-- FILE ASSETS (aggregate root)
-- =========================================================================
CREATE TABLE public.file_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID,
  folder_id UUID REFERENCES public.file_folders(id) ON DELETE SET NULL,
  bucket TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  display_name TEXT,
  mime_type TEXT NOT NULL,
  extension TEXT,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  sha256 TEXT,
  status public.file_status NOT NULL DEFAULT 'uploading',
  visibility public.file_visibility NOT NULL DEFAULT 'private',
  virus_scan_status public.file_virus_status NOT NULL DEFAULT 'pending',
  virus_scan_result JSONB,
  current_version_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ocr_text TEXT,
  preview_path TEXT,
  thumbnail_path TEXT,
  download_count INT NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(bucket, storage_path)
);
CREATE INDEX idx_file_assets_owner ON public.file_assets(owner_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_file_assets_workspace ON public.file_assets(workspace_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_file_assets_folder ON public.file_assets(folder_id);
CREATE INDEX idx_file_assets_sha ON public.file_assets(owner_id, sha256);
CREATE INDEX idx_file_assets_status ON public.file_assets(status);
CREATE INDEX idx_file_assets_expires ON public.file_assets(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_file_assets_metadata_gin ON public.file_assets USING GIN (metadata);
CREATE INDEX idx_file_assets_ai_gin ON public.file_assets USING GIN (ai_metadata);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_assets TO authenticated;
GRANT ALL ON public.file_assets TO service_role;
ALTER TABLE public.file_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "files_owner_select" ON public.file_assets FOR SELECT
  USING (auth.uid() = owner_id AND deleted_at IS NULL);
CREATE POLICY "files_owner_insert" ON public.file_assets FOR INSERT
  WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "files_owner_update" ON public.file_assets FOR UPDATE
  USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "files_owner_delete" ON public.file_assets FOR DELETE
  USING (auth.uid() = owner_id);

-- =========================================================================
-- FILE VERSIONS (immutable history)
-- =========================================================================
CREATE TABLE public.file_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.file_assets(id) ON DELETE CASCADE,
  version_no INT NOT NULL,
  storage_path TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  sha256 TEXT,
  mime_type TEXT,
  comment TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_current BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(file_id, version_no)
);
CREATE INDEX idx_file_versions_file ON public.file_versions(file_id);
GRANT SELECT, INSERT ON public.file_versions TO authenticated;
GRANT ALL ON public.file_versions TO service_role;
ALTER TABLE public.file_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "versions_via_file" ON public.file_versions FOR ALL
  USING (EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()));

-- =========================================================================
-- FILE PERMISSIONS (per-principal ACL)
-- =========================================================================
CREATE TABLE public.file_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID REFERENCES public.file_assets(id) ON DELETE CASCADE,
  folder_id UUID REFERENCES public.file_folders(id) ON DELETE CASCADE,
  principal_type public.file_principal_type NOT NULL,
  principal_id UUID,
  role public.file_permission_role NOT NULL,
  granted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (file_id IS NOT NULL OR folder_id IS NOT NULL)
);
CREATE INDEX idx_file_perms_file ON public.file_permissions(file_id);
CREATE INDEX idx_file_perms_folder ON public.file_permissions(folder_id);
CREATE INDEX idx_file_perms_principal ON public.file_permissions(principal_type, principal_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_permissions TO authenticated;
GRANT ALL ON public.file_permissions TO service_role;
ALTER TABLE public.file_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "perms_owner_manage" ON public.file_permissions FOR ALL
  USING (
    (file_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()))
    OR (folder_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.file_folders fo WHERE fo.id = folder_id AND fo.owner_id = auth.uid()))
  )
  WITH CHECK (
    (file_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()))
    OR (folder_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.file_folders fo WHERE fo.id = folder_id AND fo.owner_id = auth.uid()))
  );

-- =========================================================================
-- FILE SHARES (signed link grants)
-- =========================================================================
CREATE TABLE public.file_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID NOT NULL REFERENCES public.file_assets(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  permission public.file_permission_role NOT NULL DEFAULT 'viewer',
  password_hash TEXT,
  expires_at TIMESTAMPTZ,
  max_downloads INT,
  download_count INT NOT NULL DEFAULT 0,
  watermark BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_file_shares_file ON public.file_shares(file_id);
CREATE INDEX idx_file_shares_token ON public.file_shares(token) WHERE revoked_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_shares TO authenticated;
GRANT ALL ON public.file_shares TO service_role;
ALTER TABLE public.file_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shares_owner_all" ON public.file_shares FOR ALL
  USING (EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()));

-- =========================================================================
-- UPLOAD SESSIONS (resumable/chunked)
-- =========================================================================
CREATE TABLE public.file_upload_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_bucket TEXT NOT NULL,
  target_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT,
  total_bytes BIGINT NOT NULL,
  uploaded_bytes BIGINT NOT NULL DEFAULT 0,
  chunk_size BIGINT,
  chunk_map JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_upload_sessions_user ON public.file_upload_sessions(user_id);
CREATE INDEX idx_upload_sessions_expires ON public.file_upload_sessions(expires_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_upload_sessions TO authenticated;
GRANT ALL ON public.file_upload_sessions TO service_role;
ALTER TABLE public.file_upload_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "upload_sessions_owner" ON public.file_upload_sessions FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- =========================================================================
-- FILE EVENTS (domain event log)
-- =========================================================================
CREATE TABLE public.file_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_id UUID REFERENCES public.file_assets(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_file_events_file ON public.file_events(file_id);
CREATE INDEX idx_file_events_type ON public.file_events(event_type);
CREATE INDEX idx_file_events_time ON public.file_events(occurred_at DESC);

GRANT SELECT, INSERT ON public.file_events TO authenticated;
GRANT ALL ON public.file_events TO service_role;
ALTER TABLE public.file_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_via_file" ON public.file_events FOR SELECT
  USING (file_id IS NULL OR EXISTS (SELECT 1 FROM public.file_assets f WHERE f.id = file_id AND f.owner_id = auth.uid()));
CREATE POLICY "events_insert_owner" ON public.file_events FOR INSERT
  WITH CHECK (actor_id = auth.uid());

-- =========================================================================
-- QUOTA USAGE
-- =========================================================================
CREATE TABLE public.file_quota_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID,
  bytes_used BIGINT NOT NULL DEFAULT 0,
  files_count INT NOT NULL DEFAULT 0,
  bytes_limit BIGINT NOT NULL DEFAULT 1073741824, -- 1 GB default
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id, workspace_id)
);
CREATE INDEX idx_quota_owner ON public.file_quota_usage(owner_id);

GRANT SELECT ON public.file_quota_usage TO authenticated;
GRANT ALL ON public.file_quota_usage TO service_role;
ALTER TABLE public.file_quota_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "quota_owner_read" ON public.file_quota_usage FOR SELECT
  USING (auth.uid() = owner_id);

-- =========================================================================
-- LIFECYCLE RULES
-- =========================================================================
CREATE TABLE public.file_lifecycle_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  scope TEXT NOT NULL,           -- 'bucket' | 'folder' | 'mime' | 'tag'
  match JSONB NOT NULL DEFAULT '{}'::jsonb,
  action TEXT NOT NULL,          -- 'archive' | 'delete' | 'purge' | 'notify'
  after_days INT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.file_lifecycle_rules TO authenticated;
GRANT ALL ON public.file_lifecycle_rules TO service_role;
ALTER TABLE public.file_lifecycle_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "lifecycle_read_all" ON public.file_lifecycle_rules FOR SELECT
  USING (true);
CREATE POLICY "lifecycle_admin_manage" ON public.file_lifecycle_rules FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Seed default lifecycle rules
INSERT INTO public.file_lifecycle_rules (name, scope, match, action, after_days) VALUES
  ('Temp uploads TTL', 'bucket', '{"bucket":"temp-uploads"}'::jsonb, 'delete', 1),
  ('Tool outputs TTL', 'bucket', '{"bucket":"tool-outputs"}'::jsonb, 'archive', 30),
  ('Soft-deleted purge', 'scope', '{"deleted":true}'::jsonb, 'purge', 30);

-- =========================================================================
-- UPDATED_AT TRIGGER
-- =========================================================================
CREATE OR REPLACE FUNCTION public.tg_file_platform_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_folders_updated BEFORE UPDATE ON public.file_folders
  FOR EACH ROW EXECUTE FUNCTION public.tg_file_platform_updated_at();
CREATE TRIGGER trg_assets_updated BEFORE UPDATE ON public.file_assets
  FOR EACH ROW EXECUTE FUNCTION public.tg_file_platform_updated_at();
CREATE TRIGGER trg_shares_updated BEFORE UPDATE ON public.file_shares
  FOR EACH ROW EXECUTE FUNCTION public.tg_file_platform_updated_at();
CREATE TRIGGER trg_upload_sessions_updated BEFORE UPDATE ON public.file_upload_sessions
  FOR EACH ROW EXECUTE FUNCTION public.tg_file_platform_updated_at();
CREATE TRIGGER trg_lifecycle_updated BEFORE UPDATE ON public.file_lifecycle_rules
  FOR EACH ROW EXECUTE FUNCTION public.tg_file_platform_updated_at();

-- =========================================================================
-- STORAGE OBJECT POLICIES
-- Path convention: <bucket>/<user_id>/<...>
-- =========================================================================
CREATE POLICY "files_storage_read_own"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id IN ('user-files','tool-outputs','temp-uploads','file-previews')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "files_storage_insert_own"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('user-files','tool-outputs','temp-uploads','file-previews')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "files_storage_update_own"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('user-files','tool-outputs','temp-uploads','file-previews')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "files_storage_delete_own"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id IN ('user-files','tool-outputs','temp-uploads','file-previews')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- =========================================================================
-- FK: current_version_id -> file_versions (added last to avoid circular init)
-- =========================================================================
ALTER TABLE public.file_assets
  ADD CONSTRAINT fk_current_version
  FOREIGN KEY (current_version_id) REFERENCES public.file_versions(id) ON DELETE SET NULL;

-- =========================================================
-- File Platform Hardening
-- =========================================================

-- 1) project-files: align storage policies with workspace membership
DROP POLICY IF EXISTS project_files_read_own   ON storage.objects;
DROP POLICY IF EXISTS project_files_insert_own ON storage.objects;
DROP POLICY IF EXISTS project_files_update_own ON storage.objects;
DROP POLICY IF EXISTS project_files_delete_own ON storage.objects;

CREATE POLICY "project_files members read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'project-files'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[1]
        AND public.is_workspace_member(p.workspace_id, auth.uid())
    )
  );

CREATE POLICY "project_files members insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'project-files'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[1]
        AND public.is_workspace_member(p.workspace_id, auth.uid())
    )
  );

CREATE POLICY "project_files members update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'project-files'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[1]
        AND public.is_workspace_member(p.workspace_id, auth.uid())
    )
  );

CREATE POLICY "project_files members delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'project-files'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[1]
        AND public.is_workspace_member(p.workspace_id, auth.uid())
    )
  );

-- 2) media bucket: authenticated read, editor+ write
CREATE POLICY "media authenticated read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'media');

CREATE POLICY "media editor insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'media'
    AND (
      public.has_role(auth.uid(), 'moderator'::app_role)
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
    )
  );

CREATE POLICY "media editor update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      public.has_role(auth.uid(), 'moderator'::app_role)
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
    )
  );

CREATE POLICY "media editor delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'media'
    AND (
      public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role)
    )
  );

-- 3) avatars bucket: owner-scoped by <uid>/... path
CREATE POLICY "avatars owner read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars owner insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars owner update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

CREATE POLICY "avatars owner delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(objects.name))[1] = auth.uid()::text
  );

-- 4) media_assets: malware scan lifecycle
ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS scan_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS scanned_at  timestamptz;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'media_assets_scan_status_check'
  ) THEN
    ALTER TABLE public.media_assets
      ADD CONSTRAINT media_assets_scan_status_check
      CHECK (scan_status IN ('pending','clean','infected','skipped','error'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS media_assets_scan_status_idx
  ON public.media_assets (scan_status)
  WHERE scan_status <> 'clean';

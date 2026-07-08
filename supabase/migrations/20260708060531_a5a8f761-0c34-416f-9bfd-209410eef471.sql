
DROP POLICY IF EXISTS project_files_read_own ON storage.objects;
DROP POLICY IF EXISTS project_files_update_own ON storage.objects;
DROP POLICY IF EXISTS project_files_delete_own ON storage.objects;
DROP POLICY IF EXISTS project_files_insert_own ON storage.objects;

CREATE POLICY project_files_read_own ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND p.owner_id = auth.uid()
  )
);

CREATE POLICY project_files_insert_own ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND p.owner_id = auth.uid()
  )
);

CREATE POLICY project_files_update_own ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND p.owner_id = auth.uid()
  )
);

CREATE POLICY project_files_delete_own ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'project-files'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND p.owner_id = auth.uid()
  )
);

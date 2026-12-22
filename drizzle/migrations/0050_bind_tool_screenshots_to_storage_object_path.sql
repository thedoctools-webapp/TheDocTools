DROP POLICY "Current tool screenshots can be signed" ON storage.objects;

CREATE POLICY "Current tool screenshots can be signed"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'tool-screenshots'
  AND (
    EXISTS (
      SELECT 1
      FROM public.tools AS tool
      WHERE tool.status = 'published'
        AND tool.screenshot_url = storage.objects.name
    )
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);
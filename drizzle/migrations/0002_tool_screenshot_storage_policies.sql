-- Screenshots for the tool catalog. Bucket is private (workspace policy blocks
-- public buckets); readable via signed URLs, writable by admins only.
CREATE POLICY "Anyone can read tool screenshots"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'tool-screenshots');

CREATE POLICY "Admins can upload tool screenshots"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'tool-screenshots' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update tool screenshots"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'tool-screenshots' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete tool screenshots"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'tool-screenshots' AND public.has_role(auth.uid(), 'admin'));

-- Per-user storage upload rate limiter. Reuses public.check_rate_limit
-- (60 uploads / 60 seconds). Applies only to project-files bucket.
CREATE OR REPLACE FUNCTION public.rate_limit_storage_upload()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ok boolean;
  bucket text;
BEGIN
  IF NEW.bucket_id <> 'project-files' THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  bucket := 'storage_upload:' || auth.uid()::text;
  SELECT public.check_rate_limit(bucket, 60, 60) INTO ok;
  IF NOT ok THEN
    RAISE EXCEPTION 'upload rate limit exceeded: max 60 uploads per minute'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rate_limit_storage_upload_trg ON storage.objects;
CREATE TRIGGER rate_limit_storage_upload_trg
  BEFORE INSERT ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_storage_upload();

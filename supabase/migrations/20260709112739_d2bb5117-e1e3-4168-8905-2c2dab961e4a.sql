
-- Storage upload safety net. Runs before insert into storage.objects.
-- Blocks executables/scripts and oversize uploads on project-files.
CREATE OR REPLACE FUNCTION public.validate_storage_upload()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  mime text := NEW.metadata->>'mimetype';
  size_bytes bigint := COALESCE((NEW.metadata->>'size')::bigint, 0);
  name_lower text := lower(COALESCE(NEW.name, ''));
  blocked_ext text[] := ARRAY[
    '.exe','.dll','.bat','.cmd','.com','.msi','.scr','.pif','.vbs','.vbe',
    '.js','.jse','.wsf','.wsh','.ps1','.psm1','.sh','.bash','.zsh','.php',
    '.phtml','.jsp','.asp','.aspx','.cgi','.pl','.py','.rb','.htaccess',
    '.html','.htm','.svg'
  ];
  blocked_mime text[] := ARRAY[
    'application/x-msdownload','application/x-msdos-program','application/x-sh',
    'application/x-executable','application/x-httpd-php','text/html',
    'application/xhtml+xml','image/svg+xml','application/javascript',
    'text/javascript','application/x-javascript'
  ];
  ext text;
BEGIN
  IF NEW.bucket_id <> 'project-files' THEN
    RETURN NEW;
  END IF;

  IF size_bytes > 100 * 1024 * 1024 THEN
    RAISE EXCEPTION 'file too large: max 100MB per file, got % bytes', size_bytes
      USING ERRCODE = 'check_violation';
  END IF;

  IF mime IS NULL OR length(mime) = 0 THEN
    RAISE EXCEPTION 'missing mimetype on upload' USING ERRCODE = 'check_violation';
  END IF;

  IF mime = ANY(blocked_mime) THEN
    RAISE EXCEPTION 'mimetype % is not allowed', mime USING ERRCODE = 'check_violation';
  END IF;

  FOREACH ext IN ARRAY blocked_ext LOOP
    IF name_lower LIKE '%' || ext THEN
      RAISE EXCEPTION 'file extension % is not allowed', ext USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_storage_upload_trg ON storage.objects;
CREATE TRIGGER validate_storage_upload_trg
  BEFORE INSERT OR UPDATE ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION public.validate_storage_upload();

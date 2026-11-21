CREATE OR REPLACE FUNCTION public.prevent_user_file_storage_identity_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') AND (
       NEW.owner_id IS DISTINCT FROM OLD.owner_id
    OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
    OR NEW.bucket IS DISTINCT FROM OLD.bucket
    OR NEW.storage_path IS DISTINCT FROM OLD.storage_path
    OR NEW.size_bytes IS DISTINCT FROM OLD.size_bytes
    OR NEW.sha256 IS DISTINCT FROM OLD.sha256
    OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
    OR NEW.status IS DISTINCT FROM OLD.status
    OR NEW.virus_scan_status IS DISTINCT FROM OLD.virus_scan_status
    OR NEW.virus_scan_result IS DISTINCT FROM OLD.virus_scan_result
    OR NEW.current_version_id IS DISTINCT FROM OLD.current_version_id
    OR NEW.preview_path IS DISTINCT FROM OLD.preview_path
    OR NEW.thumbnail_path IS DISTINCT FROM OLD.thumbnail_path
    OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
    OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
  ) THEN
    RAISE EXCEPTION 'file storage identity fields are managed by the file service'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_file_asset_storage_identity ON public.file_assets;
CREATE TRIGGER protect_file_asset_storage_identity
  BEFORE UPDATE ON public.file_assets
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_user_file_storage_identity_changes();
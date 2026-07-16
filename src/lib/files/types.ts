// Public types for the File Platform SDK.
export type FileBucket = "user-files" | "tool-outputs" | "temp-uploads" | "file-previews";

export interface FileAsset {
  id: string;
  owner_id: string;
  folder_id: string | null;
  filename: string;
  content_type: string;
  size_bytes: number;
  bucket: FileBucket;
  storage_path: string;
  checksum_sha256: string | null;
  status: "active" | "quarantined" | "deleted";
  scan_status?: "pending" | "clean" | "infected" | "skipped" | null;
  current_version_id?: string | null;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface UploadInitResponse {
  session_id: string;
  bucket: FileBucket;
  storage_path: string;
  upload_url: string;
  token: string;
  expires_in: number;
}

export interface UploadResult {
  asset: FileAsset;
  version_id: string;
}

export interface UploadOptions {
  bucket?: FileBucket;
  folderId?: string | null;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

export interface FileQuota {
  used_bytes: number;
  quota_bytes: number;
  file_count: number;
}

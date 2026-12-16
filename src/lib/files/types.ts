// Public types for the File Platform SDK.
export type FileBucket = "user-files" | "tool-outputs" | "temp-uploads" | "file-previews";
export type FileStatus = "uploading" | "active" | "quarantined" | "archived" | "deleted";
export type FileVirusStatus = "pending" | "clean" | "infected" | "error" | "skipped";

export interface FileAsset {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  folder_id: string | null;
  bucket: FileBucket;
  storage_path: string;
  original_name: string;
  display_name: string;
  mime_type: string;
  extension: string | null;
  size_bytes: number;
  sha256: string | null;
  status: FileStatus;
  virus_scan_status: FileVirusStatus | null;
  current_version_id: string | null;
  metadata: Record<string, unknown> | null;
  ai_metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface UploadInitResponse {
  session_id: string;
  bucket: FileBucket;
  storage_path: string;
  upload_url: string;
  token: string;
  expires_in: number;
  /** The content type the file must be stored under; storage refuses any other. */
  content_type?: string;
}

export interface UploadResult {
  asset: FileAsset;
  version_id: string;
}

export interface UploadOptions {
  bucket?: FileBucket;
  folderId?: string | null;
  fileId?: string | null;
  comment?: string | null;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

export interface FileQuota {
  used_bytes: number;
  quota_bytes: number;
  file_count: number;
}

export interface FileFolder {
  id: string;
  owner_id: string;
  parent_id: string | null;
  name: string;
  path: string;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export type SharePermission = "viewer" | "commenter" | "editor";

export interface FileShare {
  id: string;
  file_id: string;
  token: string;
  permission: SharePermission;
  expires_at: string | null;
  max_downloads: number | null;
  download_count: number;
  watermark: boolean;
  revoked_at: string | null;
  created_at: string;
}

export interface CreateShareOptions {
  permission?: SharePermission;
  password?: string | null;
  expiresAt?: string | null;
  maxDownloads?: number | null;
  watermark?: boolean;
}

export interface FileVersion {
  id: string;
  file_id: string;
  version_no: number;
  storage_path: string;
  size_bytes: number;
  sha256: string | null;
  mime_type: string | null;
  comment: string | null;
  created_by: string | null;
  is_current: boolean;
  created_at: string;
}

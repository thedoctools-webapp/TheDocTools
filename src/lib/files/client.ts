// File Platform client SDK. All modules should use this instead of calling
// supabase.storage directly, so quotas, versioning, and audit events stay consistent.
import { supabase } from "@/integrations/supabase/client";
import { sha256Hex } from "./checksum";
import { fetchDownloadObjectUrl } from "./download";
import { withTiming } from "./telemetry";
import type {
  CreateShareOptions,
  FileAsset,
  FileBucket,
  FileFolder,
  FileQuota,
  FileShare,
  FileVersion,
  UploadInitResponse,
  UploadOptions,
  UploadResult,
} from "./types";

async function invoke<T>(fn: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && "error" in (data as Record<string, unknown>)) {
    throw new Error(String((data as Record<string, unknown>).error));
  }
  return data as T;
}

function putWithProgress(url: string, file: File, contentType: string, onProgress?: (pct: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`upload_failed_${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network_error"));
    if (signal) {
      if (signal.aborted) return reject(new DOMException("aborted", "AbortError"));
      signal.addEventListener("abort", () => xhr.abort());
    }
    xhr.send(file);
  });
}

export async function uploadFile(file: File, opts: UploadOptions = {}): Promise<UploadResult> {
  const bucket: FileBucket = opts.bucket ?? "user-files";
  return withTiming("upload", async () => {
    const checksum = await sha256Hex(file);
    const init = await invoke<UploadInitResponse>("file-upload-init", {
      bucket,
      filename: file.name,
      content_type: file.type || "application/octet-stream",
      size_bytes: file.size,
    });
    await putWithProgress(init.upload_url, file, init.content_type || file.type || "application/octet-stream", opts.onProgress, opts.signal);
    return await invoke<UploadResult>("file-upload-complete", {
      session_id: init.session_id,
      checksum_sha256: checksum,
      folder_id: opts.folderId ?? null,
      file_id: opts.fileId ?? null,
      comment: opts.comment ?? null,
    });
  }, { bucket, bytes: file.size });
}

// ---------- Versions ----------

export async function listVersions(fileId: string): Promise<FileVersion[]> {
  const { data, error } = await supabase
    .from("file_versions")
    .select("id, file_id, version_no, storage_path, size_bytes, sha256, mime_type, comment, created_by, is_current, created_at")
    .eq("file_id", fileId)
    .order("version_no", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as FileVersion[];
}

export async function restoreVersion(versionId: string): Promise<void> {
  await invoke("file-version-restore", { version_id: versionId });
}

export async function uploadNewVersion(
  fileId: string,
  file: File,
  opts: { comment?: string | null; onProgress?: (pct: number) => void; signal?: AbortSignal } = {},
): Promise<UploadResult> {
  return uploadFile(file, {
    fileId,
    comment: opts.comment ?? null,
    onProgress: opts.onProgress,
    signal: opts.signal,
  });
}

export async function getDownloadUrl(assetId: string): Promise<string> {
  return withTiming("download", async () => {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error || !session?.access_token) throw new Error("not_authenticated");
    return fetchDownloadObjectUrl("file-download", { asset_id: assetId }, session.access_token);
  }, { asset_id: assetId });
}

export async function deleteFile(assetId: string, hard = false): Promise<void> {
  await withTiming("delete", async () => {
    await invoke("file-delete", { asset_id: assetId, hard });
  }, { asset_id: assetId });
}

export async function listFiles(params: { folderId?: string | null; limit?: number; offset?: number } = {}): Promise<FileAsset[]> {
  let q = supabase
    .from("file_assets")
    .select("*")
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .range(params.offset ?? 0, (params.offset ?? 0) + (params.limit ?? 50) - 1);
  if (params.folderId === null || params.folderId === undefined) q = q.is("folder_id", null);
  else q = q.eq("folder_id", params.folderId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as FileAsset[];
}

export async function getQuota(): Promise<FileQuota> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) throw new Error("not_authenticated");
  const { data } = await supabase
    .from("file_quota_usage")
    .select("bytes_used, bytes_limit, files_count")
    .eq("owner_id", uid)
    .maybeSingle();
  const row = (data ?? null) as { bytes_used?: number; bytes_limit?: number; files_count?: number } | null;
  return {
    used_bytes: Number(row?.bytes_used ?? 0),
    quota_bytes: Number(row?.bytes_limit ?? 5 * 1024 * 1024 * 1024),
    file_count: Number(row?.files_count ?? 0),
  };
}

// ---------- Folders ----------

export async function listFolders(parentId: string | null = null): Promise<FileFolder[]> {
  let q = supabase
    .from("file_folders")
    .select("id, owner_id, parent_id, name, path, is_system, created_at, updated_at")
    .order("name", { ascending: true });
  q = parentId === null ? q.is("parent_id", null) : q.eq("parent_id", parentId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as FileFolder[];
}

export async function createFolder(name: string, parentId: string | null = null): Promise<FileFolder> {
  const { data: userRes } = await supabase.auth.getUser();
  const uid = userRes.user?.id;
  if (!uid) throw new Error("not_authenticated");
  const trimmed = name.trim();
  if (!trimmed) throw new Error("name_required");

  let parentPath = "";
  if (parentId) {
    const { data: parent } = await supabase
      .from("file_folders")
      .select("path")
      .eq("id", parentId)
      .maybeSingle();
    parentPath = (parent?.path as string) ?? "";
  }
  const path = parentPath ? `${parentPath}/${trimmed}` : trimmed;

  const { data, error } = await supabase
    .from("file_folders")
    .insert({ owner_id: uid, parent_id: parentId, name: trimmed, path })
    .select("id, owner_id, parent_id, name, path, is_system, created_at, updated_at")
    .single();
  if (error) throw error;
  return data as unknown as FileFolder;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("name_required");
  const { error } = await supabase.from("file_folders").update({ name: trimmed }).eq("id", id);
  if (error) throw error;
}

export async function deleteFolder(id: string): Promise<void> {
  const { error } = await supabase.from("file_folders").delete().eq("id", id);
  if (error) throw error;
}

// ---------- Shares ----------

async function invokeShare<T>(fn: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw new Error(error.message);
  if (data && typeof data === "object" && "error" in (data as Record<string, unknown>)) {
    throw new Error(String((data as Record<string, unknown>).error));
  }
  return data as T;
}

export async function createShare(assetId: string, opts: CreateShareOptions = {}): Promise<FileShare> {
  const res = await invokeShare<{ share: FileShare }>("file-share-create", {
    asset_id: assetId,
    permission: opts.permission ?? "viewer",
    password: opts.password ?? null,
    expires_at: opts.expiresAt ?? null,
    max_downloads: opts.maxDownloads ?? null,
    watermark: !!opts.watermark,
  });
  return res.share;
}

export async function listShares(assetId: string): Promise<FileShare[]> {
  const { data, error } = await supabase
    .from("file_shares")
    .select("id, file_id, token, permission, expires_at, max_downloads, download_count, watermark, revoked_at, created_at")
    .eq("file_id", assetId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as FileShare[];
}

export async function revokeShare(shareId: string): Promise<void> {
  const { error } = await supabase
    .from("file_shares")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", shareId);
  if (error) throw error;
}

export function shareUrl(token: string): string {
  const base = typeof window !== "undefined" ? window.location.origin : "";
  return `${base}/share/${encodeURIComponent(token)}`;
}

// ---------- Move ----------

export async function moveFile(assetId: string, folderId: string | null): Promise<void> {
  const { error } = await supabase
    .from("file_assets")
    .update({ folder_id: folderId })
    .eq("id", assetId);
  if (error) throw error;
}

export async function moveFolder(folderId: string, parentId: string | null): Promise<void> {
  if (folderId === parentId) throw new Error("cannot_move_into_self");
  // Load new parent path (if any) to recompute path
  let parentPath = "";
  if (parentId) {
    const { data: parent } = await supabase.from("file_folders").select("path").eq("id", parentId).maybeSingle();
    parentPath = (parent?.path as string) ?? "";
  }
  const { data: cur } = await supabase.from("file_folders").select("name").eq("id", folderId).maybeSingle();
  const name = (cur?.name as string) ?? "";
  const path = parentPath ? `${parentPath}/${name}` : name;
  const { error } = await supabase
    .from("file_folders")
    .update({ parent_id: parentId, path })
    .eq("id", folderId);
  if (error) throw error;
}

export async function getFolderPath(folderId: string | null): Promise<FileFolder[]> {
  if (!folderId) return [];
  const chain: FileFolder[] = [];
  let current: string | null = folderId;
  // Walk parents (safety cap at 32 levels)
  for (let i = 0; i < 32 && current; i++) {
    const { data } = await supabase
      .from("file_folders")
      .select("id, owner_id, parent_id, name, path, is_system, created_at, updated_at")
      .eq("id", current)
      .maybeSingle();
    if (!data) break;
    chain.unshift(data as unknown as FileFolder);
    current = (data.parent_id as string | null) ?? null;
  }
  return chain;
}

// ---------- Virus scan (admin) ----------

export async function rescanFile(assetId: string): Promise<{ status: string }> {
  return await invoke<{ status: string }>("file-virus-scan", { asset_id: assetId, action: "rescan" });
}

export async function listQuarantined(): Promise<FileAsset[]> {
  const { data, error } = await supabase
    .from("file_assets")
    .select("*")
    .or("virus_scan_status.eq.infected,status.eq.quarantined")
    .neq("status", "deleted")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as FileAsset[];
}


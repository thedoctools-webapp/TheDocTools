// File Platform client SDK. All modules should use this instead of calling
// supabase.storage directly, so quotas, versioning, and audit events stay consistent.
import { supabase } from "@/integrations/supabase/client";
import { sha256Hex } from "./checksum";
import { withTiming } from "./telemetry";
import type {
  CreateShareOptions,
  FileAsset,
  FileBucket,
  FileFolder,
  FileQuota,
  FileShare,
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

function putWithProgress(url: string, file: File, onProgress?: (pct: number) => void, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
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
    await putWithProgress(init.upload_url, file, opts.onProgress, opts.signal);
    return await invoke<UploadResult>("file-upload-complete", {
      session_id: init.session_id,
      checksum_sha256: checksum,
      folder_id: opts.folderId ?? null,
    });
  }, { bucket, bytes: file.size });
}

export async function getDownloadUrl(assetId: string): Promise<string> {
  return withTiming("download", async () => {
    const res = await invoke<{ download_url: string }>("file-download", { asset_id: assetId });
    return res.download_url;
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

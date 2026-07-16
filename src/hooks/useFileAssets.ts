// React hooks over the File Platform SDK.
import { useCallback, useEffect, useState } from "react";
import { deleteFile, getQuota, listFiles, uploadFile } from "@/lib/files";
import type { FileAsset, FileBucket, FileQuota } from "@/lib/files/types";

export function useFileAssets(folderId: string | null = null) {
  const [assets, setAssets] = useState<FileAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listFiles({ folderId });
      setAssets(rows);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [folderId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const remove = useCallback(
    async (id: string, hard = false) => {
      await deleteFile(id, hard);
      await refresh();
    },
    [refresh],
  );

  return { assets, loading, error, refresh, remove };
}

export interface UploadTask {
  id: string;
  file: File;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
  asset?: FileAsset;
}

export function useFileUploader(opts: { bucket?: FileBucket; folderId?: string | null } = {}) {
  const [tasks, setTasks] = useState<UploadTask[]>([]);

  const upload = useCallback(
    async (files: File[]): Promise<UploadTask[]> => {
      const newTasks: UploadTask[] = files.map((f) => ({
        id: crypto.randomUUID(),
        file: f,
        progress: 0,
        status: "uploading",
      }));
      setTasks((prev) => [...prev, ...newTasks]);

      const results = await Promise.all(
        newTasks.map(async (t) => {
          try {
            const res = await uploadFile(t.file, {
              bucket: opts.bucket,
              folderId: opts.folderId ?? null,
              onProgress: (pct) =>
                setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, progress: pct } : x))),
            });
            setTasks((prev) =>
              prev.map((x) => (x.id === t.id ? { ...x, progress: 100, status: "done", asset: res.asset } : x)),
            );
            return { ...t, status: "done" as const, progress: 100, asset: res.asset };
          } catch (e) {
            const msg = (e as Error).message;
            setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: "error", error: msg } : x)));
            return { ...t, status: "error" as const, error: msg };
          }
        }),
      );
      return results;
    },
    [opts.bucket, opts.folderId],
  );

  const clear = useCallback(() => setTasks([]), []);

  return { tasks, upload, clear };
}

export function useFileQuota() {
  const [quota, setQuota] = useState<FileQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      setQuota(await getQuota());
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { quota, loading, refresh };
}

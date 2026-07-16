// React hook for the File Platform version history.
import { useCallback, useEffect, useState } from "react";
import { listVersions, restoreVersion, uploadNewVersion } from "@/lib/files";
import type { FileVersion, UploadResult } from "@/lib/files/types";

export function useFileVersions(fileId: string | null | undefined) {
  const [versions, setVersions] = useState<FileVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!fileId) return;
    setLoading(true);
    setError(null);
    try {
      setVersions(await listVersions(fileId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [fileId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const restore = useCallback(
    async (versionId: string) => {
      setBusyId(versionId);
      try {
        await restoreVersion(versionId);
        await refresh();
      } finally {
        setBusyId(null);
      }
    },
    [refresh],
  );

  const uploadVersion = useCallback(
    async (file: File, comment?: string): Promise<UploadResult | null> => {
      if (!fileId) return null;
      setBusyId("upload");
      try {
        const result = await uploadNewVersion(fileId, file, { comment: comment ?? null });
        await refresh();
        return result;
      } finally {
        setBusyId(null);
      }
    },
    [fileId, refresh],
  );

  return { versions, loading, error, busyId, refresh, restore, uploadVersion };
}

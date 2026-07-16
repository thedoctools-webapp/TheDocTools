import { useCallback, useEffect, useState } from "react";
import { bulkPurge, bulkRestore, listTrash, purgeFile, restoreFile } from "@/lib/files/bulk";
import type { FileAsset } from "@/lib/files/types";

export function useTrash() {
  const [items, setItems] = useState<FileAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await listTrash());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const restore = useCallback(
    async (id: string) => {
      await restoreFile(id);
      await refresh();
    },
    [refresh],
  );

  const purge = useCallback(
    async (id: string) => {
      await purgeFile(id);
      await refresh();
    },
    [refresh],
  );

  const restoreMany = useCallback(
    async (ids: string[]) => {
      await bulkRestore(ids);
      await refresh();
    },
    [refresh],
  );

  const purgeMany = useCallback(
    async (ids: string[]) => {
      await bulkPurge(ids);
      await refresh();
    },
    [refresh],
  );

  return { items, loading, error, refresh, restore, purge, restoreMany, purgeMany };
}

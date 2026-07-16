// React hooks for folders and shares in the File Platform.
import { useCallback, useEffect, useState } from "react";
import {
  createFolder,
  createShare,
  deleteFolder,
  listFolders,
  listShares,
  renameFolder,
  revokeShare,
} from "@/lib/files";
import type { CreateShareOptions, FileFolder, FileShare } from "@/lib/files/types";

export function useFileFolders(parentId: string | null = null) {
  const [folders, setFolders] = useState<FileFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setFolders(await listFolders(parentId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [parentId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(
    async (name: string) => {
      await createFolder(name, parentId);
      await refresh();
    },
    [parentId, refresh],
  );

  const rename = useCallback(
    async (id: string, name: string) => {
      await renameFolder(id, name);
      await refresh();
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteFolder(id);
      await refresh();
    },
    [refresh],
  );

  return { folders, loading, error, refresh, create, rename, remove };
}

export function useFileShares(assetId: string | null) {
  const [shares, setShares] = useState<FileShare[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!assetId) {
      setShares([]);
      return;
    }
    setLoading(true);
    try {
      setShares(await listShares(assetId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [assetId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(
    async (opts: CreateShareOptions = {}) => {
      if (!assetId) throw new Error("no_asset");
      const s = await createShare(assetId, opts);
      await refresh();
      return s;
    },
    [assetId, refresh],
  );

  const revoke = useCallback(
    async (shareId: string) => {
      await revokeShare(shareId);
      await refresh();
    },
    [refresh],
  );

  return { shares, loading, error, refresh, create, revoke };
}

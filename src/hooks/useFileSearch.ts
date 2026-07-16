import { useCallback, useEffect, useState } from "react";
import { searchFiles, setAssetTags, getAssetTags, type FileSearchParams } from "@/lib/files/search";
import type { FileAsset } from "@/lib/files/types";

export function useFileSearch(initial: FileSearchParams = {}) {
  const [params, setParams] = useState<FileSearchParams>(initial);
  const [results, setResults] = useState<FileAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (next?: FileSearchParams) => {
    const p = next ?? params;
    setLoading(true);
    setError(null);
    try {
      const rows = await searchFiles(p);
      setResults(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    const h = setTimeout(() => { void run(); }, 200);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.query, params.mimePrefix, params.folderId, JSON.stringify(params.tags)]);

  return { params, setParams, results, loading, error, refresh: run };
}

export function useAssetTags(assetId: string | null) {
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!assetId) return;
    setLoading(true);
    try {
      setTags(await getAssetTags(assetId));
    } finally {
      setLoading(false);
    }
  }, [assetId]);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback(async (next: string[]) => {
    if (!assetId) return;
    await setAssetTags(assetId, next);
    setTags(next);
  }, [assetId]);

  return { tags, loading, save, refresh: load };
}

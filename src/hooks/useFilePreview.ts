import { useEffect, useState } from "react";
import { getPreviewDataUrl, previewKind } from "@/lib/files/preview";
import type { FileAsset } from "@/lib/files/types";

export function useFilePreview(asset: Pick<FileAsset, "id" | "mime_type" | "status"> | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!asset) {
      setUrl(null);
      return;
    }
    if (previewKind(asset) === "none" || previewKind(asset) === "video") {
      setUrl(null);
      return;
    }
    setLoading(true);
    getPreviewDataUrl(asset)
      .then((u) => {
        if (alive) setUrl(u);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [asset?.id, asset?.mime_type, asset?.status]);

  return { url, loading, kind: asset ? previewKind(asset) : ("none" as const) };
}

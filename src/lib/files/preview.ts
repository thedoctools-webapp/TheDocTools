// Client-side preview generation for file assets. Privacy-preserving:
// the file bytes are streamed from a signed URL, rendered locally, and
// the resulting data URL is cached in memory only. No server upload.
import { loadPdfJs } from "@/tools/shared/pdfText";
import { getDownloadUrl } from "./client";
import type { FileAsset } from "./types";

const CACHE = new Map<string, string>();
const INFLIGHT = new Map<string, Promise<string | null>>();
const MAX_DIM = 320;

export type PreviewKind = "image" | "pdf" | "video" | "none";

export function previewKind(a: Pick<FileAsset, "mime_type">): PreviewKind {
  const m = (a.mime_type || "").toLowerCase();
  if (m.startsWith("image/")) return "image";
  if (m === "application/pdf") return "pdf";
  if (m.startsWith("video/")) return "video";
  return "none";
}

async function renderImage(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_DIM / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_canvas_ctx");
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  return canvas.toDataURL("image/jpeg", 0.8);
}

async function renderPdfFirstPage(url: string): Promise<string> {
  const buf = await (await fetch(url)).arrayBuffer();
  const pdfjsLib = await loadPdfJs();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  try {
    const page = await doc.getPage(1);
    const v = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, MAX_DIM / Math.max(v.width, v.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no_canvas_ctx");
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    doc.destroy();
  }
}

/**
 * Get a data-URL thumbnail for a file asset, or null if the type is not previewable.
 * Results are cached in-memory per session.
 */
export async function getPreviewDataUrl(asset: Pick<FileAsset, "id" | "mime_type" | "status">): Promise<string | null> {
  if (asset.status !== "active") return null;
  const kind = previewKind(asset);
  if (kind === "none" || kind === "video") return null;
  if (CACHE.has(asset.id)) return CACHE.get(asset.id)!;
  if (INFLIGHT.has(asset.id)) return INFLIGHT.get(asset.id)!;

  const p = (async () => {
    try {
      const url = await getDownloadUrl(asset.id);
      const dataUrl = kind === "image" ? await renderImage(url) : await renderPdfFirstPage(url);
      CACHE.set(asset.id, dataUrl);
      return dataUrl;
    } catch {
      return null;
    } finally {
      INFLIGHT.delete(asset.id);
    }
  })();
  INFLIGHT.set(asset.id, p);
  return p;
}

export function clearPreviewCache(assetId?: string) {
  if (assetId) CACHE.delete(assetId);
  else CACHE.clear();
}

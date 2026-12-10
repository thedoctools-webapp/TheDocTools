// Saving a canvas as a picture file of a named type. A browser that cannot
// write the asked type silently writes a PNG instead; these helpers refuse
// that, so a download is always the type its name says.
import { encodeBmp, encodeGif, wrapPngAsIco } from "@/tools/shared/pictureFiles";

const LABELS: Record<string, string> = { "image/jpeg": "JPG", "image/png": "PNG", "image/webp": "WebP" };

/** Passes the blob on only when the browser really wrote the asked type. */
export function assertSavedAs(blob: Blob | null, mime: string): Blob {
  if (!blob) throw new Error("The picture could not be saved.");
  if (blob.type !== mime) throw new Error(`This browser cannot save ${LABELS[mime] ?? mime} pictures. Choose another type or use a current version of Chrome, Edge or Firefox.`);
  return blob;
}

/** The types every current browser can write from a canvas. Anything else must use a writer of our own. */
export const browserWritable = (mime: string) => mime === "image/jpeg" || mime === "image/png" || mime === "image/webp";

export type PictureFormat = "jpeg" | "png" | "webp" | "gif" | "bmp" | "ico";

export async function canvasToPicture(canvas: HTMLCanvasElement, format: PictureFormat, quality?: number): Promise<Blob> {
  const raster = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("The picture could not be read.");
    return { width: canvas.width, height: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
  };
  if (format === "bmp") return new Blob([encodeBmp(raster()) as BlobPart], { type: "image/bmp" });
  if (format === "gif") return new Blob([encodeGif(raster()).bytes as BlobPart], { type: "image/gif" });
  const mime = format === "ico" ? "image/png" : `image/${format}`;
  const blob = assertSavedAs(await new Promise<Blob | null>((done) => canvas.toBlob(done, mime, quality)), mime);
  if (format !== "ico") return blob;
  return new Blob([wrapPngAsIco(new Uint8Array(await blob.arrayBuffer()), canvas.width, canvas.height) as BlobPart], { type: "image/x-icon" });
}

// Browser side of pixelImage: reads and writes picture files with the browser's own decoder and a canvas.
import { InvalidImageInput, MAX_PIXELS, type PixelCodec, type Raster } from "./pixelImage";

async function open(bytes: Uint8Array): Promise<ImageBitmap> {
  const blob = new Blob([bytes as BlobPart]);
  try { return await createImageBitmap(blob, { imageOrientation: "from-image" }); }
  catch { return await createImageBitmap(blob); }
}

function canvasFor(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d canvas");
  return { canvas, ctx };
}

export const browserCodec: PixelCodec = {
  async decode(bytes, name): Promise<Raster> {
    const bitmap = await open(bytes);
    try {
      const { width, height } = bitmap;
      if (width * height > MAX_PIXELS) {
        throw new InvalidImageInput(`${name} is ${width} x ${height} pixels. This tool handles pictures up to ${MAX_PIXELS / 1_000_000} million pixels; make it smaller first.`);
      }
      const { ctx } = canvasFor(width, height);
      ctx.drawImage(bitmap, 0, 0);
      return { width, height, data: ctx.getImageData(0, 0, width, height).data };
    } finally { bitmap.close(); }
  },
  async encode(raster, mime, quality) {
    const { canvas, ctx } = canvasFor(raster.width, raster.height);
    if (mime === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, raster.width, raster.height); }
    const image = new ImageData(new Uint8ClampedArray(raster.data), raster.width, raster.height);
    if (mime === "image/jpeg") {
      // putImageData would replace the white backing, so see-through areas are drawn over it instead.
      const layer = canvasFor(raster.width, raster.height);
      layer.ctx.putImageData(image, 0, 0);
      ctx.drawImage(layer.canvas, 0, 0);
    } else ctx.putImageData(image, 0, 0);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, mime, quality));
    if (!blob) throw new Error("picture could not be saved");
    // A browser that cannot write the asked type silently writes PNG instead; refuse rather than mislabel the file.
    if (blob.type !== mime) throw new InvalidImageInput(`This browser cannot save ${mime === "image/webp" ? "WebP" : mime === "image/jpeg" ? "JPG" : "PNG"} pictures. Use a current version of Chrome, Edge or Firefox, or choose another type.`);
    return new Uint8Array(await blob.arrayBuffer());
  },
};

/** A small copy of a picture for live previews. `scale` is preview size divided by full size. */
export async function decodePreview(file: Blob, maxSide = 360): Promise<{ raster: Raster; scale: number }> {
  const bitmap = await open(new Uint8Array(await file.arrayBuffer()));
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale)), height = Math.max(1, Math.round(bitmap.height * scale));
    const { ctx } = canvasFor(width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    return { raster: { width, height, data: ctx.getImageData(0, 0, width, height).data }, scale };
  } finally { bitmap.close(); }
}

/** The size of a picture as it is seen (a camera's turn note applied). */
export async function pictureSize(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await open(new Uint8Array(await file.arrayBuffer()));
  try { return { width: bitmap.width, height: bitmap.height }; } finally { bitmap.close(); }
}

/** The middle of a picture at its real size, at most maxWidth x maxHeight pixels, for previews of effects that depend on real pixels. */
export async function decodeDetail(file: Blob, maxWidth = 80, maxHeight = 60): Promise<Raster> {
  const bitmap = await open(new Uint8Array(await file.arrayBuffer()));
  try {
    const width = Math.min(bitmap.width, maxWidth), height = Math.min(bitmap.height, maxHeight);
    const { ctx } = canvasFor(width, height);
    ctx.drawImage(bitmap, Math.floor((bitmap.width - width) / 2), Math.floor((bitmap.height - height) / 2), width, height, 0, 0, width, height);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } finally { bitmap.close(); }
}

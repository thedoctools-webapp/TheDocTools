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
    return new Uint8Array(await blob.arrayBuffer());
  },
};

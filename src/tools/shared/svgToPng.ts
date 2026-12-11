// Browser side: turns SVG the app wrote itself into a PNG file of the same pixel size.
import { encodePng } from "./pngWrite";

export async function svgToPng(svg: string): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const picture = new Image();
    await new Promise<void>((done, fail) => {
      picture.onload = () => done();
      picture.onerror = () => fail(new Error("The picture could not be drawn."));
      picture.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) throw new Error("The picture could not be drawn.");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(picture, 0, 0);
    return (await encodePng(ctx.getImageData(0, 0, canvas.width, canvas.height))).bytes;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function savePng(bytes: Uint8Array, fileName: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

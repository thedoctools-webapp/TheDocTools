import type { EngineContext, EngineResult, FileInput } from "../types";
import { readImageDpi } from "@/lib/imageDpi";
import { InvalidImageInput, numberBetween } from "../shared/pixelImage";
import { runPictureReport } from "../shared/pictureReport";
import { sniffPicture } from "../shared/pictureSniff";

export interface Options { printDpi: number }
const SOURCE = { JFIF: "JFIF block of the JPG", EXIF: "EXIF block of the JPG", PNG: "pHYs block of the PNG" };
const two = (v: number) => v.toFixed(2);
/** Print size in inches and centimetres for a pixel size at the given DPI. */
export const printSize = (w: number, h: number, dpiX: number, dpiY: number) => `${two(w / dpiX)} x ${two(h / dpiY)} in (${two((w / dpiX) * 2.54)} x ${two((h / dpiY) * 2.54)} cm)`;

export const run = (input: FileInput[], options: Options, ctx: EngineContext): Promise<EngineResult> => runPictureReport(input, ctx, (file) => {
  const printDpi = numberBetween(options.printDpi, 1, 4800, "Print DPI");
  const found = sniffPicture(file.bytes);
  if (found.type !== "jpeg" && found.type !== "png") throw new InvalidImageInput(found.type === "unknown" ? `${file.name} is not a JPG or PNG picture.` : `${file.name} is a ${found.label} file. This tool reads the DPI of JPG and PNG files only.`);
  if (!found.width || !found.height) throw new InvalidImageInput(`${file.name} is damaged: its pixel size could not be read.`);
  // A photo stored on its side is seen with width and height swapped, and so are the two DPI values.
  const turned = (found.orientation ?? 1) >= 5;
  const w = turned ? found.height : found.width, h = turned ? found.width : found.height;
  const copy = new Uint8Array(file.bytes);
  const stored = readImageDpi(copy.buffer);
  const dpiX = stored ? (turned ? stored.dpiY : stored.dpiX) : 0, dpiY = stored ? (turned ? stored.dpiX : stored.dpiY) : 0;
  const none = "Not stored in this file";
  const rows: [string, string][] = [
    ["File type (read from the content)", found.label],
    ["Horizontal DPI", stored ? String(dpiX) : none],
    ["Vertical DPI", stored ? String(dpiY) : none],
    ["Where the DPI is stored", stored ? SOURCE[stored.source] : none],
    ["Pixel size", `${w} x ${h}${turned ? " (as seen, after the stored turn)" : ""}`],
    ["Print size at the stored DPI", stored ? printSize(w, h, dpiX, dpiY) : "Unknown: no DPI is stored"],
    [`Print size at ${printDpi} DPI`, printSize(w, h, printDpi, printDpi)],
  ];
  return { title: "DPI", rows, note: stored ? `${file.name} stores ${dpiX === dpiY ? `${dpiX} DPI` : `${dpiX} x ${dpiY} DPI`}.` : `${file.name} stores no DPI. Nothing is assumed.` };
});

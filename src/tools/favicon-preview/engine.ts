import type { EngineContext, EngineResult, FileInput } from "../types";
import { runPictureReport, sizeWithBytes } from "../shared/pictureReport";
import { InvalidImageInput } from "../shared/pixelImage";
import { sniffPicture } from "../shared/pictureSniff";

/** Sizes the preview shows, in CSS pixels: browser tab, sharp tab on dense screens, taskbar and shortcut sizes, phone home screen. */
export const PREVIEW_SIZES = [16, 32, 48, 64, 180] as const;

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext): Promise<EngineResult> => runPictureReport(input, ctx, (file) => {
  const found = sniffPicture(file.bytes);
  if (found.type === "unknown") throw new InvalidImageInput(`${file.name} is not a picture type this tool recognises.`);
  const rows: [string, string][] = [["Real file type", found.label]];
  const { width, height } = found;
  if (found.type === "svg") rows.push(["Pixel size", "None: an SVG is drawn sharp at every size"]);
  else if (width && height) {
    rows.push(["Pixel size", `${width} x ${height}`]);
    rows.push(["Square", width === height ? "Yes" : `No. Icons are shown in a square, so a ${width} x ${height} picture is squeezed or padded. Crop it square first.`]);
    const side = Math.min(width, height);
    rows.push(["Sharp in a browser tab (32 pixels or more)", side >= 32 ? "Yes" : `No: only ${side} pixels, so it is enlarged and looks soft on dense screens`]);
    rows.push(["Sharp as a phone home screen icon (180 pixels or more)", side >= 180 ? "Yes" : `No: only ${side} pixels`]);
  } else rows.push(["Pixel size", "Not stated in the file header"]);
  if (found.type === "ico" && found.frames !== undefined) rows.push(["Pictures in the ICO file", String(found.frames)]);
  if (found.animated) rows.push(["Animated", "Yes. Most browsers show only the first frame as the icon."]);
  if (found.alpha !== undefined) rows.push(["Header says it holds see-through areas", found.alpha ? "Yes" : "No"]);
  rows.push(["File size", sizeWithBytes(file.bytes.byteLength)]);
  const square = found.type === "svg" || !width || !height || width === height;
  return { title: "Favicon check", rows, note: `${file.name} is a ${found.label} file${width && height ? `, ${width} x ${height}` : ""}${square ? "" : ", not square"}.` };
});

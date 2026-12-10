import type { EngineContext, EngineResult, FileInput } from "../types";
import { alphaReport, InvalidImageInput, MAX_PIXELS, type PixelCodec } from "../shared/pixelImage";
import { runPictureReport, shareText } from "../shared/pictureReport";
import { sniffPicture, type PictureType } from "../shared/pictureSniff";

const CAN_HOLD: Partial<Record<PictureType, string>> = {
  png: "Yes", webp: "Yes", avif: "Yes", tiff: "Yes", ico: "Yes", svg: "Yes",
  gif: "Yes, but only fully see-through pixels",
  jpeg: "No", bmp: "Rarely: most programs ignore it",
};
const n = (v: number) => v.toLocaleString("en-US");

export const run = (input: FileInput[], _options: unknown, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPictureReport(input, ctx, async (file) => {
  const found = sniffPicture(file.bytes);
  const io = codec ?? (await import("../shared/pixelImageBrowser")).browserCodec;
  const raster = await io.decode(file.bytes, file.name);
  if (raster.width * raster.height > MAX_PIXELS) throw new InvalidImageInput(`${file.name} is too large to check.`);
  ctx.onProgress(60, "Counting pixels");
  const a = alphaReport(raster);
  const any = a.clear + a.partly > 0;
  const rows: [string, string][] = [
    ["See-through areas", any ? "Yes" : "No"],
    ["File type (read from the content)", found.label],
    ["Can this type hold see-through areas", CAN_HOLD[found.type] ?? "Not known"],
    ["Picture size", `${raster.width} x ${raster.height} pixels (${n(a.total)} in total)`],
    ["Fully see-through pixels", `${n(a.clear)} (${shareText(a.clear, a.total)})`],
    ["Partly see-through pixels", `${n(a.partly)} (${shareText(a.partly, a.total)})`],
    ["Solid pixels", `${n(a.solid)} (${shareText(a.solid, a.total)})`],
    ["Lowest opacity found", `${a.lowest} of 255`],
    ["Area that holds everything visible", a.box ? `${a.box.width} x ${a.box.height} pixels, starting ${a.box.left} from the left and ${a.box.top} from the top` : "Nothing is visible: every pixel is fully see-through"],
  ];
  if (found.animated) rows.push(["Animated file", "Only the first frame was checked"]);
  return { title: "Transparency", rows, note: any ? `This picture has see-through areas: ${n(a.clear + a.partly)} of ${n(a.total)} pixels.` : "This picture has no see-through areas: every pixel is solid." };
});

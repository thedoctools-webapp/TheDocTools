import type { EngineContext, EngineResult, FileInput } from "../types";
import { applyOrientation, InvalidImageInput, readJpegInfo, sizeText, turnClockwise, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface OrientationOptions { turn: 0 | 90 | 180 | 270 }
const MARKER_TEXT: Record<number, string> = { 2: "mirrored", 3: "upside down", 4: "mirrored upside down", 5: "mirrored and on its side", 6: "on its side, needs a quarter turn right", 7: "mirrored and on its side", 8: "on its side, needs a quarter turn left" };

export const run = (input: FileInput[], options: OrientationOptions, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => {
  if (![0, 90, 180, 270].includes(options.turn)) throw new InvalidImageInput("Choose a turn of 0, 90, 180 or 270 degrees.");
  const info = readJpegInfo(file.bytes);
  const marker = info?.orientation ?? null;
  const stored = marker !== null && marker > 1;
  if (!stored && options.turn === 0) throw new InvalidImageInput(`${file.name} has no stored turn to fix. Choose an extra turn to rotate it yourself.`);
  // Browsers apply the marker while reading; if this one did not (size still as stored), apply it here.
  const missed = stored && marker >= 5 && info!.width !== info!.height && raster.width === info!.width && raster.height === info!.height;
  const upright = turnClockwise(missed ? applyOrientation(raster, marker!) : raster, options.turn);
  const parts = [sizeText(upright)];
  if (stored) parts.push(`stored turn note ${marker} (${MARKER_TEXT[marker!]}) applied and removed`);
  if (options.turn) parts.push(`turned ${options.turn} degrees clockwise`);
  const jpeg = info !== null;
  return { outputs: [{ name: `${base}-upright.${jpeg ? "jpg" : "png"}`, raster: upright, mime: jpeg ? "image/jpeg" : "image/png" }], note: parts.join(", ") };
});

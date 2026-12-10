import type { EngineContext, EngineResult, FileInput } from "../types";
import { channel, hasTransparency, InvalidImageInput, sizeText, type Channel, runPixelTool, type PixelCodec } from "../shared/pixelImage";

export interface ChannelOptions { channel: "all" | Channel; look: "colour" | "grey" }

export const run = (input: FileInput[], options: ChannelOptions, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base) => {
  const look = options.look === "colour" ? "colour" : "grey";
  if (!["all", "red", "green", "blue", "alpha"].includes(options.channel)) throw new InvalidImageInput("Choose a channel.");
  const seeThrough = hasTransparency(raster);
  const list: Channel[] = options.channel === "all" ? (seeThrough ? ["red", "green", "blue", "alpha"] : ["red", "green", "blue"]) : [options.channel];
  const extra = options.channel === "alpha" && !seeThrough ? ", no see-through areas so alpha is all white" : "";
  return { outputs: list.map((c) => ({ name: `${base}-${c}.png`, raster: channel(raster, c, look) })), note: `${sizeText(raster)}, ${list.join(", ")}${extra}` };
});

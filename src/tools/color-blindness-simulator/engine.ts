import type { EngineContext, EngineResult, FileInput } from "../types";
import { InvalidImageInput, runPixelTool, saved, sizeText, type PixelCodec, type Raster, type SaveAs } from "../shared/pixelImage";

const has = (object: object, key: string) => Object.prototype.hasOwnProperty.call(object, key);

export type VisionType = "protanopia" | "deuteranopia" | "tritanopia" | "protanomaly" | "deuteranomaly" | "tritanomaly" | "achromatopsia";
export interface Options { type: VisionType; saveAs: SaveAs }

/**
 * Colour-mixing tables from Machado, Oliveira and Fernandes (2009), "A Physiologically-based Model for
 * Simulation of Color Vision Deficiency": severity 1.0 for the "-opia" types and 0.6 for the "-omaly" types.
 * They apply to linear light, so pixels are taken out of sRGB first and put back afterwards.
 * Total colour blindness keeps only the brightness (Rec. 709 weights).
 */
export const VISION: Record<VisionType, { name: string; about: string; matrix: readonly number[] }> = {
  protanopia: { name: "Protanopia", about: "No working red cones", matrix: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998] },
  deuteranopia: { name: "Deuteranopia", about: "No working green cones", matrix: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881] },
  tritanopia: { name: "Tritanopia", about: "No working blue cones", matrix: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] },
  protanomaly: { name: "Protanomaly", about: "Weak red cones", matrix: [0.38545, 0.769005, -0.154455, 0.100526, 0.829802, 0.069673, -0.007442, -0.02219, 1.029632] },
  deuteranomaly: { name: "Deuteranomaly", about: "Weak green cones", matrix: [0.498864, 0.674741, -0.173604, 0.205199, 0.754872, 0.039929, -0.011131, 0.030969, 0.980162] },
  tritanomaly: { name: "Tritanomaly", about: "Weak blue cones", matrix: [1.104996, -0.046633, -0.058363, -0.032137, 0.971635, 0.060503, 0.001336, 0.317922, 0.680742] },
  achromatopsia: { name: "Achromatopsia", about: "No colour vision at all", matrix: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722] },
};
export const VISION_TYPES = Object.keys(VISION) as VisionType[];

const TO_LINEAR = Float64Array.from({ length: 256 }, (_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const STEPS = 65535;
const TO_SRGB = Uint8Array.from({ length: STEPS + 1 }, (_, i) => { const c = i / STEPS; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)); });
const encode = (linear: number) => TO_SRGB[linear <= 0 ? 0 : linear >= 1 ? STEPS : Math.round(linear * STEPS)];

/** The picture as the chosen kind of colour vision is modelled to see it. See-through values are untouched. */
export function apply(raster: Raster, options: Pick<Options, "type">): Raster {
  if (!has(VISION, options.type)) throw new InvalidImageInput("Choose a kind of colour vision.");
  const m = VISION[options.type].matrix;
  const src = raster.data, out = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const r = TO_LINEAR[src[i]], g = TO_LINEAR[src[i + 1]], b = TO_LINEAR[src[i + 2]];
    out[i] = encode(m[0] * r + m[1] * g + m[2] * b);
    out[i + 1] = encode(m[3] * r + m[4] * g + m[5] * b);
    out[i + 2] = encode(m[6] * r + m[7] * g + m[8] * b);
    out[i + 3] = src[i + 3];
  }
  return { width: raster.width, height: raster.height, data: out };
}

export const run = (input: FileInput[], options: Options, ctx: EngineContext, codec?: PixelCodec): Promise<EngineResult> => runPixelTool(input, ctx, codec, (raster, base, file) => ({
  outputs: [saved(base, options.type, apply(raster, options), file, options.saveAs)],
  note: `${sizeText(raster)}, as modelled for ${VISION[options.type].name.toLowerCase()} (${VISION[options.type].about.toLowerCase()})`,
}));

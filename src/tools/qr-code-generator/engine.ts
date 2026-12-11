import QRCode from "qrcode";
import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor, wholeBetween } from "../shared/colorMath";
import { matrixSvg } from "../shared/codePicture";

export type QrLevel = "L" | "M" | "Q" | "H";
export interface QrOptions { level: QrLevel; margin: number; pixels: number; dark: string; light: string }
export const DEFAULT_QR_OPTIONS: QrOptions = { level: "M", margin: 4, pixels: 512, dark: "#000000", light: "#ffffff" };
export const QR_LEVELS: ReadonlyArray<readonly [QrLevel, string]> = [["L", "Low (7%)"], ["M", "Medium (15%)"], ["Q", "High (25%)"], ["H", "Highest (30%)"]];
export const MIN_QR_PIXELS = 64, MAX_QR_PIXELS = 4096, MAX_QR_MARGIN = 10;

export interface QrMatrix { modules: number; version: number; isDark: (x: number, y: number) => boolean }

/** The text is stored exactly as typed, spaces and line breaks included. */
export function qrMatrix(text: string, level: QrLevel): QrMatrix {
  if (text === "") throw new InvalidTextInput("Type the text or web address to put in the QR code.");
  if (!QR_LEVELS.some(([known]) => known === level)) throw new InvalidTextInput("Choose an error correction level.");
  let code: ReturnType<typeof QRCode.create>;
  try {
    code = QRCode.create(text, { errorCorrectionLevel: level });
  } catch (error) {
    if (error instanceof Error && /too big/i.test(error.message)) {
      const bytes = new TextEncoder().encode(text).length;
      throw new InvalidTextInput(`This text (${bytes.toLocaleString("en-US")} bytes) does not fit in a QR code at this error correction level. Shorten it or choose a lower level; the most a QR code can hold is 2,953 bytes at Low.`);
    }
    throw error;
  }
  const { size, data } = code.modules;
  return { modules: size, version: code.version, isDark: (x, y) => data[y * size + x] === 1 };
}

/** The largest whole number of pixels per square that fits in the asked size, so every square is the same width. */
export function qrLayout(modules: number, margin: number, pixels: number): { scale: number; pixels: number } {
  const total = modules + margin * 2;
  if (pixels < total) throw new InvalidTextInput(`This code is ${total} squares wide with its border, so the picture must be at least ${total} pixels.`);
  const scale = Math.floor(pixels / total);
  return { scale, pixels: scale * total };
}

export function qrSvg(text: string, options: QrOptions): string {
  const margin = wholeBetween(options.margin, "Border", 0, MAX_QR_MARGIN);
  const asked = wholeBetween(options.pixels, "Size", MIN_QR_PIXELS, MAX_QR_PIXELS);
  const dark = cssColor(parseColor(options.dark)), light = cssColor(parseColor(options.light));
  if (dark === light) throw new InvalidTextInput("The squares and the background are the same colour, so nothing would be visible.");
  const matrix = qrMatrix(text, options.level);
  return matrixSvg(matrix.isDark, { modules: matrix.modules, margin, pixels: qrLayout(matrix.modules, margin, asked).pixels, dark, light });
}

export function run(input: string, options: QrOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => qrSvg(text, { ...DEFAULT_QR_OPTIONS, ...options }), ctx, { working: "Drawing the QR code", done: "QR code ready", failed: "QR code" });
}

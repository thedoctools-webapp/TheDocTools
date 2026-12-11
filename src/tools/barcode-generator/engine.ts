import JsBarcode from "jsbarcode";
import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { wholeBetween } from "../shared/colorMath";
import { barsSvg } from "../shared/codePicture";

export type BarcodeFormat = "code128" | "code39" | "ean13" | "ean8" | "upca" | "itf14";
export interface BarcodeOptions { value: string; format: BarcodeFormat; moduleWidth: number; barHeight: number; showText: boolean }
export const DEFAULT_BARCODE_OPTIONS: BarcodeOptions = { value: "", format: "code128", moduleWidth: 2, barHeight: 80, showText: true };
export const BARCODE_FORMATS: ReadonlyArray<readonly [BarcodeFormat, string]> = [["code128", "Code 128"], ["code39", "Code 39"], ["ean13", "EAN-13"], ["ean8", "EAN-8"], ["upca", "UPC-A"], ["itf14", "ITF-14"]];
export const BARCODE_HINTS: Record<BarcodeFormat, string> = {
  code128: "Letters, digits and symbols on a standard keyboard, up to 80 characters.",
  code39: "Capital letters, digits, spaces and - . $ / + %, up to 40 characters.",
  ean13: "12 digits (the check digit is added) or all 13 digits.",
  ean8: "7 digits (the check digit is added) or all 8 digits.",
  upca: "11 digits (the check digit is added) or all 12 digits.",
  itf14: "13 digits (the check digit is added) or all 14 digits.",
};

const NUMBERED: Partial<Record<BarcodeFormat, { digits: number; name: string; library: string }>> = {
  ean13: { digits: 13, name: "EAN-13", library: "EAN13" },
  ean8: { digits: 8, name: "EAN-8", library: "EAN8" },
  upca: { digits: 12, name: "UPC-A", library: "UPC" },
  itf14: { digits: 14, name: "ITF-14", library: "ITF14" },
};
/** Clear space on each side, in bar widths: the widest any of these types asks for. */
const QUIET = 11;

/** The GS1 check digit for a number without one: from the right, digits count three times and once in turn. */
export function gs1CheckDigit(digits: string): number {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) sum += Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10;
}

/** The full number to encode: adds a missing check digit and refuses a wrong one. */
export function barcodeValue(value: string, format: BarcodeFormat): string {
  if (value === "") throw new InvalidTextInput("Type the text or number for the barcode.");
  const numbered = NUMBERED[format];
  if (numbered) {
    const { digits, name } = numbered;
    if (!/^[0-9]+$/.test(value)) throw new InvalidTextInput(`${name} holds digits only, with no spaces or dashes.`);
    if (value.length !== digits && value.length !== digits - 1) throw new InvalidTextInput(`${name} needs ${digits - 1} digits (the check digit is added) or all ${digits}; this has ${value.length}.`);
    const body = value.slice(0, digits - 1), check = gs1CheckDigit(body);
    if (value.length === digits && Number(value[digits - 1]) !== check) throw new InvalidTextInput(`The last digit is the check digit and should be ${check} for this number, not ${value[digits - 1]}. Check the number for a typing mistake.`);
    return body + check;
  }
  if (format === "code39") {
    if (value.length > 40) throw new InvalidTextInput("Code 39 is limited to 40 characters here.");
    if (/[a-z]/.test(value)) throw new InvalidTextInput("Code 39 has capital letters only. Type the letters as capitals or choose Code 128.");
    if (!/^[0-9A-Z \-.$/+%]+$/.test(value)) throw new InvalidTextInput("Code 39 holds capital letters, digits, spaces and - . $ / + % only. Choose Code 128 for other characters.");
    return value;
  }
  if (format === "code128") {
    if (value.length > 80) throw new InvalidTextInput("Code 128 is limited to 80 characters here.");
    if (!/^[\x20-\x7e]+$/.test(value)) throw new InvalidTextInput("Code 128 holds letters, digits and symbols from a standard keyboard only, with no accents, emoji or line breaks. A QR code can hold any text.");
    return value;
  }
  throw new InvalidTextInput("Choose a barcode type.");
}

/** The bars as a string of 1 (bar) and 0 (space), one character per narrowest bar width. */
export function barcodeBits(value: string, format: BarcodeFormat): { bits: string; text: string } {
  const text = barcodeValue(value, format);
  const target: { encodings?: { data: string }[] } = {};
  let valid = true;
  (JsBarcode as unknown as (target: object, text: string, options: object) => void)(target, text, { format: NUMBERED[format]?.library ?? (format === "code39" ? "CODE39" : "CODE128"), flat: true, valid: (ok: boolean) => { valid = ok; } });
  const bits = (target.encodings ?? []).map((part) => part.data).join("");
  if (!valid || !bits) throw new Error(`Barcode library refused ${format}`);
  return { bits, text };
}

export function barcodeSvg(options: BarcodeOptions): string {
  const moduleWidth = wholeBetween(options.moduleWidth, "Bar width", 1, 8);
  const barHeight = wholeBetween(options.barHeight, "Bar height", 20, 400);
  const { bits, text } = barcodeBits(options.value, options.format);
  return barsSvg(bits, { moduleWidth, barHeight, quiet: QUIET, text: options.showText ? text : undefined });
}

export function run(_input: string, options: BarcodeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => barcodeSvg({ ...DEFAULT_BARCODE_OPTIONS, ...options }), ctx, { working: "Drawing the barcode", done: "Barcode ready", failed: "Barcode" });
}

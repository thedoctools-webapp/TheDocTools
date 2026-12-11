// @vitest-environment node
import { describe, expect, it } from "vitest";
import { BarcodeFormat as ZFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, QRCodeReader, RGBLuminanceSource } from "@zxing/library";
import { barsSvg, matrixSvg, xmlText } from "./codePicture";
import { qrLayout, qrMatrix, qrSvg, DEFAULT_QR_OPTIONS } from "../qr-code-generator/engine";
import { barcodeBits, barcodeSvg, barcodeValue, gs1CheckDigit, DEFAULT_BARCODE_OPTIONS, type BarcodeFormat } from "../barcode-generator/engine";
import { borderRadiusCss, borderRadiusValue, DEFAULT_BORDER_RADIUS_OPTIONS } from "../border-radius-generator/engine";
import { gradientValue, DEFAULT_GRADIENT_OPTIONS } from "../gradient-generator/engine";
import { shadowValue, DEFAULT_CSS_SHADOW_OPTIONS } from "../css-shadow-generator/engine";
import { buildEmojiData, loadEmojiData, searchEmoji, withSkinTone } from "../emoji-picker/engine";

/** Reads a drawn code back the way a scanner app does. */
function scan(width: number, height: number, isDark: (x: number, y: number) => boolean, reader: { decode: (bitmap: BinaryBitmap, hints?: Map<DecodeHintType, unknown>) => { getText(): string; getBarcodeFormat(): ZFormat } }, hints?: Map<DecodeHintType, unknown>) {
  const pixels = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels[y * width + x] = isDark(x, y) ? 0 : 255;
  return reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height))), hints);
}

function scanQr(text: string, level: "L" | "M" | "Q" | "H") {
  const matrix = qrMatrix(text, level), scale = 4, margin = 4, side = (matrix.modules + margin * 2) * scale;
  const at = (v: number) => Math.floor(v / scale) - margin;
  return scan(side, side, (x, y) => { const mx = at(x), my = at(y); return mx >= 0 && my >= 0 && mx < matrix.modules && my < matrix.modules && matrix.isDark(mx, my); }, new QRCodeReader()).getText();
}

function scanBars(value: string, format: BarcodeFormat) {
  const { bits } = barcodeBits(value, format), scale = 3, quiet = 11, width = (bits.length + quiet * 2) * scale;
  const hints = new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [ZFormat.CODE_128, ZFormat.CODE_39, ZFormat.EAN_13, ZFormat.EAN_8, ZFormat.UPC_A, ZFormat.ITF]]]);
  const result = scan(width, 60, (x) => bits[Math.floor(x / scale) - quiet] === "1", new MultiFormatReader(), hints);
  return [ZFormat[result.getBarcodeFormat()], result.getText()];
}

describe("QR Code Generator", () => {
  it.each([["https://example.com/a?b=1&c=<2>", "M"], ["Zoë 日本語 🙂\nsecond line ", "H"], ["0123456789012345678901234567890", "L"], [" leading space", "Q"]] as const)("scans back exactly as typed: %j", (text, level) => {
    expect(scanQr(text, level)).toBe(text);
  });
  it("refuses empty text and text that cannot fit, naming the size", () => {
    expect(() => qrMatrix("", "M")).toThrow(/Type the text/);
    expect(() => qrMatrix("x".repeat(3000), "L")).toThrow(/3,000 bytes.*does not fit/);
    expect(qrMatrix("x".repeat(2953), "L").version).toBe(40);
  });
  it("uses whole pixels per square and never a picture smaller than the code", () => {
    expect(qrLayout(21, 4, 512)).toEqual({ scale: 17, pixels: 493 });
    expect(() => qrLayout(177, 4, 100)).toThrow(/at least 185 pixels/);
  });
  it("writes parsed colours only and refuses unreadable or equal ones", () => {
    const svg = qrSvg("hi", { ...DEFAULT_QR_OPTIONS, dark: "navy", light: "rgba(255, 255, 255, 0)" });
    expect(svg).toContain('fill="#000080"');
    expect(svg).toContain('fill="rgba(255, 255, 255, 0)"');
    expect(svg).toContain('viewBox="0 0 29 29"');
    expect(() => qrSvg("hi", { ...DEFAULT_QR_OPTIONS, dark: '"/><script>alert(1)</script>' })).toThrow();
    expect(() => qrSvg("hi", { ...DEFAULT_QR_OPTIONS, dark: "#fff", light: "white" })).toThrow(/same colour/);
    expect(() => qrSvg("hi", { ...DEFAULT_QR_OPTIONS, margin: 11 })).toThrow(/Border/);
  });
  it("draws every dark square once", () => {
    const svg = matrixSvg((x, y) => x === y, { modules: 3, margin: 1, pixels: 50, dark: "#000000", light: "#ffffff" });
    expect(svg).toContain('d="M1 1h1v1h-1zM2 2h1v1h-1zM3 3h1v1h-1z"');
  });
});

describe("Barcode Generator", () => {
  it.each([
    ["Hello-123 ~<&>", "code128", "CODE_128", "Hello-123 ~<&>"],
    ["ABC-12 $/+%", "code39", "CODE_39", "ABC-12 $/+%"],
    ["590123412345", "ean13", "EAN_13", "5901234123457"],
    ["5901234123457", "ean13", "EAN_13", "5901234123457"],
    ["9638507", "ean8", "EAN_8", "96385074"],
    ["03600029145", "upca", "UPC_A", "036000291452"],
    ["1001234567890", "itf14", "ITF", "10012345678902"],
  ] as const)("%s as %s scans back", (value, format, scannedAs, text) => {
    expect(scanBars(value, format)).toEqual([scannedAs, text]);
  });
  it("works out GS1 check digits", () => {
    expect(gs1CheckDigit("400638133393")).toBe(1);
    expect(gs1CheckDigit("03600029145")).toBe(2);
    expect(gs1CheckDigit("7351353")).toBe(7);
  });
  it("refuses a wrong check digit and says the right one", () => {
    expect(() => barcodeValue("5901234123458", "ean13")).toThrow(/should be 7.*not 8/);
    expect(() => barcodeValue("12345", "ean13")).toThrow(/12 digits.*this has 5/);
    expect(() => barcodeValue("5901 234", "ean8")).toThrow(/digits only/);
  });
  it("refuses characters a type cannot hold instead of changing them", () => {
    expect(() => barcodeValue("abc", "code39")).toThrow(/capital letters only/);
    expect(() => barcodeValue("A*B", "code39")).toThrow(/Code 128/);
    expect(() => barcodeValue("café", "code128")).toThrow(/standard keyboard/);
    expect(() => barcodeValue("A\tB", "code128")).toThrow(/standard keyboard/);
    expect(() => barcodeValue("", "code128")).toThrow(/Type the text/);
  });
  it("writes the typed text as text, never as markup", () => {
    const svg = barcodeSvg({ ...DEFAULT_BARCODE_OPTIONS, value: "</text><script>x</script>" });
    expect(svg).toContain("&lt;/text&gt;&lt;script&gt;x&lt;/script&gt;");
    expect(svg).not.toContain("<script>");
    expect(barcodeSvg({ ...DEFAULT_BARCODE_OPTIONS, value: "AB", showText: false })).not.toContain("<text");
    expect(xmlText(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
  it("sizes the picture from the bar width and keeps a clear zone", () => {
    const svg = barsSvg("101", { moduleWidth: 2, barHeight: 50, quiet: 11 });
    expect(svg).toContain('width="50" height="70"');
    expect(svg).toContain('d="M22 10h2v50h-2zM26 10h2v50h-2z"');
    expect(() => barcodeSvg({ ...DEFAULT_BARCODE_OPTIONS, value: "A", moduleWidth: 0 })).toThrow(/Bar width/);
  });
});

describe("Border Radius Generator", () => {
  const make = (topLeft: number, topRight: number, bottomRight: number, bottomLeft: number, unit: "px" | "%" | "rem" = "px") => borderRadiusValue({ topLeft, topRight, bottomRight, bottomLeft, unit });
  it("writes the shortest form that means the same", () => {
    expect(make(20, 20, 20, 20)).toBe("20px");
    expect(make(10, 30, 10, 30)).toBe("10px 30px");
    expect(make(10, 30, 50, 30)).toBe("10px 30px 50px");
    expect(make(10, 20, 30, 40)).toBe("10px 20px 30px 40px");
    expect(make(10, 20, 10, 40)).toBe("10px 20px 10px 40px");
    expect(make(0, 0, 0, 0)).toBe("0");
    expect(make(1.5, 1.5, 1.5, 1.5, "rem")).toBe("1.5rem");
    expect(borderRadiusCss(DEFAULT_BORDER_RADIUS_OPTIONS)).toBe(".rounded-box {\n  border-radius: 20px;\n}");
  });
  it("refuses values outside the unit's range", () => {
    expect(() => make(-1, 0, 0, 0)).toThrow(/Top left.*0 to 1000/);
    expect(() => make(0, 60, 0, 0, "%")).toThrow(/Top right.*0 to 50/);
    expect(() => make(0, 0, Number.NaN, 0)).toThrow(/Bottom right/);
  });
});

describe("Gradient Generator", () => {
  it("writes each type with parsed colours and positions", () => {
    expect(gradientValue(DEFAULT_GRADIENT_OPTIONS)).toBe("linear-gradient(90deg, #667eea 0%, #764ba2 100%)");
    expect(gradientValue({ kind: "radial", angle: 0, stops: [{ color: "red", position: 0 }, { color: "rgba(0,0,255,0.5)", position: 60 }, { color: "#fff", position: 100 }] })).toBe("radial-gradient(circle, #ff0000 0%, rgba(0, 0, 255, 0.5) 60%, #ffffff 100%)");
    expect(gradientValue({ ...DEFAULT_GRADIENT_OPTIONS, kind: "conic", angle: 45 })).toBe("conic-gradient(from 45deg, #667eea 0%, #764ba2 100%)");
  });
  it("refuses unreadable colours, bad order and too few colours", () => {
    expect(() => gradientValue({ ...DEFAULT_GRADIENT_OPTIONS, stops: [{ color: "red;} body{display:none", position: 0 }, { color: "blue", position: 100 }] })).toThrow(/Colour 1/);
    expect(() => gradientValue({ ...DEFAULT_GRADIENT_OPTIONS, stops: [{ color: "red", position: 80 }, { color: "blue", position: 20 }] })).toThrow(/Position 2 \(20%\) comes before position 1 \(80%\)/);
    expect(() => gradientValue({ ...DEFAULT_GRADIENT_OPTIONS, stops: [{ color: "red", position: 0 }] })).toThrow(/2 to 6 colours/);
    expect(() => gradientValue({ ...DEFAULT_GRADIENT_OPTIONS, angle: 400 })).toThrow(/Angle/);
  });
});

describe("CSS Shadow Generator", () => {
  it("writes the shadow with opacity applied to the typed colour", () => {
    expect(shadowValue(DEFAULT_CSS_SHADOW_OPTIONS)).toBe("4px 4px 10px 0 rgba(0, 0, 0, 0.2)");
    expect(shadowValue({ ...DEFAULT_CSS_SHADOW_OPTIONS, x: -3, y: 0, color: "navy", opacity: 100, inset: true })).toBe("inset -3px 0 10px 0 #000080");
    expect(shadowValue({ ...DEFAULT_CSS_SHADOW_OPTIONS, color: "rgba(255, 0, 0, 0.5)", opacity: 50 })).toBe("4px 4px 10px 0 rgba(255, 0, 0, 0.25)");
  });
  it("refuses an unreadable colour and a negative blur", () => {
    expect(() => shadowValue({ ...DEFAULT_CSS_SHADOW_OPTIONS, color: "red; background:url(//x)" })).toThrow();
    expect(() => shadowValue({ ...DEFAULT_CSS_SHADOW_OPTIONS, blur: -1 })).toThrow(/Blur/);
    expect(() => shadowValue({ ...DEFAULT_CSS_SHADOW_OPTIONS, opacity: 101 })).toThrow(/Opacity/);
  });
});

describe("Emoji Picker", () => {
  const cps = (text: string) => Array.from(text).map((c) => c.codePointAt(0)!.toString(16).toUpperCase()).join(" ");
  it("loads the full Unicode list with groups", async () => {
    const data = await loadEmojiData();
    expect(data.list.length).toBeGreaterThan(1800);
    expect(data.groups).toContain("Smileys & Emotion");
    expect(new Set(data.list.map((entry) => entry.emoji)).size).toBe(data.list.length);
  });
  it("finds by name, by search word, by several words and by the emoji itself", async () => {
    const data = await loadEmojiData();
    expect(searchEmoji(data, "rocket")[0].emoji).toBe("🚀");
    expect(searchEmoji(data, "red heart")[0].emoji).toBe("❤️");
    expect(searchEmoji(data, "HAPPY").map((entry) => entry.emoji)).toContain("😀");
    expect(searchEmoji(data, "🚀").map((entry) => entry.name)).toEqual(["rocket"]);
    expect(searchEmoji(data, "zzzzqq")).toEqual([]);
    expect(searchEmoji(data, "", "Flags").every((entry) => entry.group === "Flags")).toBe(true);
    expect(searchEmoji(data, "cat", "Flags").some((entry) => entry.emoji === "🐈")).toBe(false);
    expect(searchEmoji(data, "  ").length).toBe(data.list.length);
  });
  it("ranks names that start with the search first", () => {
    const data = buildEmojiData([{ name: "G", emojis: [{ emoji: "a", name: "big star", skin_tone_support: false, emoji_version: "1.0" }, { emoji: "b", name: "sun", skin_tone_support: false, emoji_version: "1.0" }, { emoji: "c", name: "star", skin_tone_support: false, emoji_version: "1.0" }] }], { b: ["star", "bright_light"] });
    expect(searchEmoji(data, "star").map((entry) => entry.emoji)).toEqual(["c", "a", "b"]);
    expect(searchEmoji(data, "bright light").map((entry) => entry.emoji)).toEqual(["b"]);
  });
  it("places skin tones where Unicode says", () => {
    expect(cps(withSkinTone({ emoji: "👍", skinTones: true }, "medium"))).toBe("1F44D 1F3FD");
    expect(cps(withSkinTone({ emoji: "✌️", skinTones: true }, "dark"))).toBe("270C 1F3FF");
    expect(cps(withSkinTone({ emoji: "🕵️‍♂️", skinTones: true }, "light"))).toBe("1F575 1F3FB 200D 2642 FE0F");
    expect(cps(withSkinTone({ emoji: "🧑‍🤝‍🧑", skinTones: true }, "medium-light"))).toBe("1F9D1 1F3FC 200D 1F91D 200D 1F9D1 1F3FC");
    expect(cps(withSkinTone({ emoji: "👩‍🦰", skinTones: true }, "medium-dark"))).toBe("1F469 1F3FE 200D 1F9B0");
    expect(withSkinTone({ emoji: "😀", skinTones: false }, "dark")).toBe("😀");
    expect(withSkinTone({ emoji: "👍", skinTones: true }, "none")).toBe("👍");
  });
});

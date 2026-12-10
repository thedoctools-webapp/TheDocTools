import { describe, expect, it } from "vitest";
import { CSS_COLOR_NAMES, contrastRatio, parseColor, ratioText, relativeLuminance, toCmykText, toHex, toHslText, toHsvText, toRgbText } from "./colorMath";
import { InvalidTextInput } from "./textTransform";
import { colorCodeReport } from "../color-code-converter/engine";
import { nearestPassing, wcagPairReport } from "../wcag-color-pair/engine";
import { paletteContrastReport } from "../color-accessibility-checker/engine";
import { tintShadeReport, tintShadeScale } from "../tint-shade-generator/engine";
import { harmonyColors, harmonyReport } from "../color-harmony-generator/engine";
import { randomColors } from "../random-color-generator/engine";

const ratio = (a: string, b: string) => contrastRatio(parseColor(a), parseColor(b));

describe("colorMath", () => {
  it("reads every spelling of the same colour", () => {
    for (const text of ["#5B8CFF", "5b8cff", "rgb(91, 140, 255)", "rgb(91 140 255)", "rgba(91,140,255,1)", "rgb(91 140 255 / 100%)"]) expect(toHex(parseColor(text))).toBe("#5b8cff");
    expect(toHex(parseColor("#58f"))).toBe("#5588ff");
    expect(toHex(parseColor("#58f8"))).toBe("#5588ff88");
    expect(toHex(parseColor("Navy"))).toBe("#000080");
    expect(toHex(parseColor("hsl(120, 100%, 50%)"))).toBe("#00ff00");
    expect(toHex(parseColor("hsl(-120deg 100% 50%)"))).toBe("#0000ff");
    expect(toHex(parseColor("rgb(100%, 0%, 0%)"))).toBe("#ff0000");
    expect(CSS_COLOR_NAMES.size).toBe(148);
  });
  it("refuses what it cannot read instead of guessing", () => {
    for (const text of ["", "#12345", "rgb(300, 0, 0)", "rgb(1, 2)", "hsl(10, 50, 50)", "hsl(10, 120%, 50%)", "blurple", "rgb(1,2,3,2)", "#ggg"]) expect(() => parseColor(text)).toThrow(InvalidTextInput);
  });
  it("keeps the colour when a hex is written back as HSL", () => {
    for (const hex of ["#123456", "#5b8cff", "#fefefe", "#010203", "#c0ffee", "#7f8081"]) expect(toHex(parseColor(toHslText(parseColor(hex))))).toBe(hex);
  });
  it("writes the usual forms", () => {
    const color = parseColor("#ff8000");
    expect(toRgbText(color)).toBe("rgb(255, 128, 0)");
    expect(toHslText(color)).toBe("hsl(30.1, 100%, 50%)");
    expect(toHsvText(color)).toBe("hsv(30.1, 100%, 100%)");
    expect(toCmykText(color)).toBe("cmyk(0%, 50%, 100%, 0%)");
    expect(toCmykText(parseColor("black"))).toBe("cmyk(0%, 0%, 0%, 100%)");
    expect(toRgbText(parseColor("#00000080"))).toBe("rgba(0, 0, 0, 0.502)");
  });
  it("matches the WCAG reference values", () => {
    expect(relativeLuminance(parseColor("#fff"))).toBe(1);
    expect(relativeLuminance(parseColor("#000"))).toBe(0);
    expect(ratio("#000", "#fff")).toBe(21);
    expect(ratio("#fff", "#fff")).toBe(1);
    expect(ratioText(ratio("#777777", "#ffffff"))).toBe("4.47:1");
    expect(ratioText(ratio("#767676", "#ffffff"))).toBe("4.54:1");
    expect(ratioText(ratio("#ff0000", "#ffffff"))).toBe("3.99:1");
    expect(ratioText(4.4999)).toBe("4.49:1");
  });
  it("lays a see-through text colour over the background and refuses a see-through background", () => {
    expect(ratio("rgba(0,0,0,0.5)", "#ffffff")).toBeCloseTo(ratio("#808080", "#ffffff"), 6);
    expect(() => ratio("#000", "rgba(255,255,255,0.5)")).toThrow(InvalidTextInput);
  });
});

describe("colour tools", () => {
  it("converts a list of colours and names the bad line", () => {
    const report = colorCodeReport("#ff0000\nrgb(0, 0, 128)");
    expect(report).toContain("#ff0000\n  HEX: #ff0000\n  RGB: rgb(255, 0, 0)\n  HSL: hsl(0, 100%, 50%)\n  HSV: hsv(0, 100%, 100%)\n  CMYK: cmyk(0%, 100%, 100%, 0%)\n  CSS name: red");
    expect(report).toContain("CSS name: navy");
    expect(() => colorCodeReport("red\nnope")).toThrow(/^Line 2: "nope" is not a colour/);
  });
  it("reports a failing pair with the nearest colours that pass", () => {
    const report = wcagPairReport({ foreground: "#ffffff", background: "#5b8cff" });
    expect(report.startsWith("Contrast ratio: 3.16:1\n")).toBe(true);
    expect(report).toContain("FAIL  Normal text, level AA (4.5:1)");
    expect(report).toContain("PASS  Large text, level AA (3:1)");
    expect(report).toContain("To reach 4.5:1 by changing the text colour (same hue, nearest lightness): darker #2a2a2a");
    expect(report).toContain("No lighter or darker version of this text colour reaches 7:1");
    const suggested = /To reach 4\.5:1 by changing the background instead: darker (#[0-9a-f]{6})/.exec(report)![1];
    expect(ratio("#ffffff", suggested)).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#ffffff", suggested)).toBeLessThan(4.6);
    const grey = parseColor("#888888");
    const white = parseColor("#ffffff");
    const { lighter, darker } = nearestPassing(grey, white, 4.5);
    expect(lighter).toBeUndefined();
    expect(darker).toBe("#767676");
    expect(ratio("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("#777777", "#ffffff")).toBeLessThan(4.5);
  });
  it("passes black on white at every level", () => {
    const report = wcagPairReport({ foreground: "black", background: "white" });
    expect(report.startsWith("Contrast ratio: 21.00:1\n")).toBe(true);
    expect(report).not.toContain("FAIL");
  });
  it("counts each palette pair once", () => {
    const report = paletteContrastReport("Text: #ffffff\nBackground: #000000\nMuted: #777777");
    expect(report).toContain("Colours: 3\nPairs: 3 ");
    expect(report).toContain("Reach AA for normal text (4.5:1): 2 of 3");
    expect(report).toContain("Text + Background   21.00:1  AAA");
    expect(report).toContain("Text + Muted         4.47:1  AA for large text only");
    expect(() => paletteContrastReport("a: #fff\na: #000")).toThrow(/used twice/);
    expect(() => paletteContrastReport("#fff")).toThrow(/at least two/);
    expect(() => paletteContrastReport("#fff\nfff8")).toThrow(/Line 2: .*see-through/);
  });
  it("builds a scale around the base colour", () => {
    const scale = tintShadeScale("#5b8cff");
    expect(scale).toHaveLength(11);
    expect(scale.find((entry) => entry.step === 500)!.hex).toBe("#5b8cff");
    expect(tintShadeScale("#000000")[0].hex).toBe("#e6e6e6");
    expect(tintShadeScale("#ffffff")[10].hex).toBe("#1a1a1a");
    expect(tintShadeReport({ base: "#5b8cff", name: "brand", format: "css" })).toContain("  --brand-500: #5b8cff;");
    expect(tintShadeReport({ base: "#5b8cff", name: "brand-blue", format: "tailwind" }).startsWith('"brand-blue": {\n  50: "')).toBe(true);
    expect(() => tintShadeReport({ base: "#5b8cff", name: "1; }", format: "css" })).toThrow(InvalidTextInput);
  });
  it("turns the hue for each scheme", () => {
    expect(harmonyColors("#ff0000", "complementary").map((c) => c.hex)).toEqual(["#ff0000", "#00ffff"]);
    expect(harmonyColors("#ff0000", "triadic").map((c) => c.hex)).toEqual(["#ff0000", "#00ff00", "#0000ff"]);
    expect(harmonyColors("#ff0000", "square").map((c) => c.hex)).toEqual(["#ff0000", "#80ff00", "#00ffff", "#8000ff"]);
    expect(harmonyColors("#123456", "analogous")[1].hex).toBe("#123456");
    expect(harmonyColors("#ff0000", "monochromatic").filter((c) => c.hex === "#ff0000")).toHaveLength(1);
    expect(harmonyReport({ base: "#808080", harmony: "triadic", format: "list", name: "color" })).toContain("grey with no hue");
    expect(harmonyReport({ base: "red", harmony: "complementary", format: "css", name: "accent" })).toBe(":root {\n  --accent-1: #ff0000;\n  --accent-2: #00ffff;\n}");
  });
  it("can produce the first and the last colour", () => {
    expect(randomColors({ count: 3, format: "hex" }, () => [0, 0xffffff, 0x5b8cff])).toBe("#000000\n#ffffff\n#5b8cff");
    expect(randomColors({ count: 1, format: "rgb" }, () => [0x5b8cff])).toBe("rgb(91, 140, 255)");
    expect(randomColors({ count: 100, format: "hex" }).split("\n").every((line) => /^#[0-9a-f]{6}$/.test(line))).toBe(true);
    expect(() => randomColors({ count: 0, format: "hex" })).toThrow(InvalidTextInput);
    expect(() => randomColors({ count: 101, format: "hex" })).toThrow(InvalidTextInput);
  });
});

import { cssButton } from "../css-button-generator/engine";
import { cssLoader } from "../css-loader-generator/engine";
import { shadowLayers } from "../shadow-layer-generator/engine";
import { svgBlob } from "../svg-blob-generator/engine";
import { svgPattern } from "../svg-pattern-generator/engine";

describe("design generators read the colour instead of gluing digits to it", () => {
  it("writes a button for a colour name and picks the readable label colour", () => {
    const dark = cssButton({ color: "navy", label: "Save <now>", radius: 8 });
    expect(dark).toContain("background: #000080;");
    expect(dark).toContain("color: #ffffff;");
    expect(dark).toContain("box-shadow: 0 4px 12px rgba(0, 0, 128, 0.25);");
    expect(dark).toContain('<button class="btn" type="button">Save &lt;now&gt;</button>');
    const light = cssButton({ color: "#ff0", label: "Go", radius: 0 });
    expect(light).toContain("background: #ffff00;");
    expect(light).toContain("color: #000000;");
    expect(light).toContain("contrast 19.55:1");
    expect(() => cssButton({ color: "#4ecdc", label: "Go", radius: 8 })).toThrow(InvalidTextInput);
    expect(() => cssButton({ color: "red", label: " ", radius: 8 })).toThrow(/text for the button/);
    expect(() => cssButton({ color: "red", label: "Go", radius: 8.5 })).toThrow(/Corner radius/);
  });
  it("writes the loader that was chosen", () => {
    const spinner = cssLoader({ color: "rgb(255, 0, 0)", size: 40, kind: "spinner" });
    expect(spinner).toContain("border: 4px solid rgba(255, 0, 0, 0.2);");
    expect(spinner).toContain("border-top-color: #ff0000;");
    expect(spinner).not.toContain("loader-dots");
    const dots = cssLoader({ color: "#f00", size: 40, kind: "dots" });
    expect(dots).toContain("width: 10px;");
    expect(dots).not.toContain("loader-spin");
    expect(() => cssLoader({ color: "#f00", size: 0, kind: "dots" })).toThrow(/Size/);
  });
  it("fades each shadow layer by opacity", () => {
    expect(shadowLayers({ color: "#000", layers: 2 })).toBe(".shadow-layered {\n  box-shadow:\n    2px 2px 4px rgba(0, 0, 0, 0.27),\n    4px 4px 8px rgba(0, 0, 0, 0.24);\n}");
    expect(() => shadowLayers({ color: "#000", layers: 11 })).toThrow(/Layers/);
  });
  it("draws a closed blob in the typed colour", () => {
    const middle = svgBlob({ color: "hsl(0, 100%, 50%)", points: 4 }, (count) => Array(count).fill(500_000));
    expect(middle).toBe('<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">\n  <path d="M 200.0 100.0 Q 250.0 150.0 200.0 200.0 Q 150.0 250.0 100.0 200.0 Q 50.0 150.0 100.0 100.0 Q 150.0 50.0 200.0 100.0 Z" fill="#ff0000" />\n</svg>');
    expect(() => svgBlob({ color: '" onload="x', points: 4 })).toThrow(InvalidTextInput);
    expect(() => svgBlob({ color: "red", points: 2 })).toThrow(/Points/);
  });
  it("draws each pattern type", () => {
    expect(svgPattern({ color: "red", size: 20, kind: "dots" })).toContain('<circle cx="10" cy="10" r="3.33" fill="#ff0000"/>');
    expect(svgPattern({ color: "red", size: 20, kind: "grid" })).toContain('<rect width="20" height="20" fill="none" stroke="#ff0000" stroke-width="0.5"/>');
    expect(svgPattern({ color: "#ff000080", size: 8, kind: "lines" })).toContain('stroke="rgba(255, 0, 0, 0.502)"');
    expect(() => svgPattern({ color: "red", size: 3, kind: "dots" })).toThrow(/Tile size/);
  });
});

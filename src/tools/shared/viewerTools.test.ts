// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger, type EngineContext, type EngineResult } from "../types";
import { evaluateRegex, REGEX_LIMITS } from "./regexRun";
import { matchReport, run as runRegex } from "../regex-tester/engine";
import { findPattern, run as runFind, type FindReplaceOptions } from "../find-and-replace/engine";
import { childPath, findJsonMistake, formatJson, jsonStats } from "../json-formatter/engine";
import { parseJsonLossless } from "./jsonText";
import { svgPath, DEFAULT_SVG_PATH_OPTIONS } from "../svg-path-editor/engine";
import { polygonClipPath, polygonPoints, polygonSvg, DEFAULT_SVG_POLYGON_OPTIONS } from "../svg-polygon-generator/engine";
import { fontPairCss, fontsUrl, nearestWeight, previewUrl, DEFAULT_FONT_PAIR_OPTIONS } from "../font-pairing-visualizer/engine";
import { run as runJsonToExcel } from "../json-to-excel/engine";
import { openWorkbook } from "./workbook";
import { apply as simulate, VISION, VISION_TYPES } from "../color-blindness-simulator/engine";
import { blendMask, stamp, watermarkPlan, DEFAULT_OPTIONS as WATERMARK } from "../image-watermark-previewer/engine";
import { readSvgSize, runSvgConvert, targetSize, type SvgRasterizer } from "./svgRaster";
import { run as runFavicon } from "../favicon-preview/engine";
import { makeRaster, type PixelCodec, type Raster } from "./pixelImage";
import { encodePng } from "./pngWrite";

const ctx: EngineContext = { onProgress() {}, signal: new AbortController().signal, logger: silentLogger };
const text = (r: EngineResult<string>) => { if ("error" in r) throw new Error(r.error.message); return r.data; };
const refusal = (r: EngineResult<unknown>) => { if (!("error" in r)) throw new Error("expected a refusal"); return r.error.message; };
const bytes = (s: string) => new TextEncoder().encode(s);

describe("pattern runner", () => {
  it("lists matches with numbered and named groups and replaces with group references", () => {
    const out = evaluateRegex({ pattern: "(?<year>\\d{4})-(\\d{2})", flags: "g", text: "2024-05 and 2025-11", replacement: "$2/$<year>" });
    expect(out.count).toBe(2);
    expect(out.matches[1]).toEqual({ match: "2025-11", index: 12, groups: ["2025", "11"], named: [["year", "2025"]] });
    expect(out.replaced).toBe("05/2024 and 11/2025");
    expect(matchReport(out)).toBe('2 matches\n1. "2024-05" at index 0\n   group 1: "2024"\n   group 2: "05"\n   group named year: "2024"\n2. "2025-11" at index 12\n   group 1: "2025"\n   group 2: "11"\n   group named year: "2025"');
  });
  it("without the g flag finds and replaces only the first match", () => {
    const out = evaluateRegex({ pattern: "a", flags: "", text: "banana", replacement: "o" });
    expect([out.count, out.replaced]).toEqual([1, "bonana"]);
  });
  it("steps over an emoji as one character on empty matches", () => {
    const out = evaluateRegex({ pattern: "", flags: "gu", text: "a😀b", replacement: "-" });
    expect(out.count).toBe(4);
    expect(out.replaced).toBe("-a-😀-b-");
  });
  it("counts every match but lists only the first 500", () => {
    const out = evaluateRegex({ pattern: ".", flags: "g", text: "a".repeat(REGEX_LIMITS.matches + 20), replacement: "x" });
    expect([out.count, out.matches.length, out.error]).toEqual([520, 500, ""]);
    expect(out.replaced).toBe("x".repeat(520));
  });
  it("refuses bad flags, bad patterns, oversized input and oversized results", () => {
    expect(evaluateRegex({ pattern: "a", flags: "gg", text: "a" }).error).toContain("Flags can be");
    expect(evaluateRegex({ pattern: "a", flags: "x", text: "a" }).error).toContain("Flags can be");
    expect(evaluateRegex({ pattern: "[", flags: "g", text: "abc" }).error).not.toBe("");
    expect(evaluateRegex({ pattern: "a".repeat(513), flags: "", text: "" }).error).toContain("Pattern is too long");
    expect(evaluateRegex({ pattern: "a", flags: "g", text: "a".repeat(50_001) }).error).toContain("Text is too long");
    const big = evaluateRegex({ pattern: "a", flags: "g", text: "a".repeat(50_000), replacement: "$&".repeat(2000) });
    expect(big.error).toContain("too large");
    expect(big.replaced.length).toBe(50_000);
  });
  it("regex tester refuses an empty pattern and passes errors on", async () => {
    expect(refusal(await runRegex("abc", { pattern: "", flags: "g", mode: "match", replacement: "" }, ctx, evaluateRegex))).toBe("Enter a pattern first.");
    expect(refusal(await runRegex("abc", { pattern: "(", flags: "g", mode: "match", replacement: "" }, ctx, evaluateRegex))).toMatch(/Unterminated|Invalid/);
    expect(text(await runRegex("a1b22", { pattern: "\\d+", flags: "g", mode: "replace", replacement: "#" }, ctx, evaluateRegex))).toBe("a#b#");
    expect(text(await runRegex("abc", { pattern: "z", flags: "g", mode: "match", replacement: "" }, ctx, evaluateRegex))).toBe("0 matches");
  });
});

describe("find and replace", () => {
  const find = (input: string, o: Partial<FindReplaceOptions>) => runFind(input, { find: "", replace: "", caseSensitive: false, wholeWord: false, regex: false, ...o }, ctx, evaluateRegex);
  it("takes the search and the replacement literally outside regex mode", async () => {
    expect(text(await find("a.b a+b axb", { find: "a.b", replace: "$&$1" }))).toBe("$&$1 a+b axb");
    expect(text(await find("price (USD)", { find: "(USD)", replace: "[EUR]" }))).toBe("price [EUR]");
  });
  it("ignores case unless asked, in any alphabet", async () => {
    expect(text(await find("Straße STRASSE Мир мир", { find: "мир", replace: "X" }))).toBe("Straße STRASSE X X");
    expect(text(await find("Cat cat", { find: "cat", replace: "dog", caseSensitive: true }))).toBe("Cat dog");
  });
  it("finds whole words by letters of every language", async () => {
    expect(text(await find("cat concat café cat.", { find: "cat", replace: "X", wholeWord: true }))).toBe("X concat café X.");
    expect(text(await find("Мир, мировой мир", { find: "мир", replace: "X", wholeWord: true }))).toBe("X, мировой X");
  });
  it("uses group references in regex mode", async () => {
    expect(text(await find("john smith", { find: "(\\w+) (\\w+)", replace: "$2, $1", regex: true }))).toBe("smith, john");
  });
  it("refuses an empty search and says when nothing matched", async () => {
    expect(refusal(await find("abc", { find: "" }))).toBe("Enter the text to find first.");
    expect(refusal(await find("abc", { find: "z", replace: "y" }))).toBe("Nothing in the text matched, so nothing was replaced.");
    expect(findPattern({ find: "a", replace: "", caseSensitive: true, wholeWord: false, regex: false }).flags).toBe("gu");
  });
});

describe("json formatter", () => {
  it("keeps long numbers, decimals and repeated keys exactly as written", () => {
    expect(formatJson('{"id":12345678901234567890,"p":1.50,"a":[1,{"b":null}],"id":2}', { indent: "2" })).toBe('{\n  "id": 12345678901234567890,\n  "p": 1.50,\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ],\n  "id": 2\n}');
    expect(formatJson('{"a":[]}', { indent: "tab" })).toBe('{\n\t"a": []\n}');
    expect(formatJson("[1,2]", { indent: "4" })).toBe("[\n    1,\n    2\n]");
  });
  it("names the line and column of the first mistake", () => {
    expect(findJsonMistake('{\n  "a": 1,\n  "b": 2,\n}')).toEqual({ line: 4, column: 1, message: "There is a comma before this closing brace with no entry after it" });
    expect(findJsonMistake("{'a': 1}")).toMatchObject({ line: 1, column: 2 });
    expect(findJsonMistake('{"a": 01}')).toMatchObject({ line: 1, column: 7 });
    expect(findJsonMistake('[1, 2')).toMatchObject({ line: 1, column: 6 });
    expect(findJsonMistake('{"a": "x\ny"}')).toMatchObject({ line: 1, column: 9 });
    expect(findJsonMistake('{"a": 1} x')).toMatchObject({ line: 1, column: 10 });
    expect(findJsonMistake("")).toMatchObject({ message: "The text is empty" });
    expect(() => formatJson('{"a": tru}', { indent: "2" })).toThrow('Line 1, column 7: Expected a value but found "t".');
  });
  it("agrees with the browser's own JSON reader on what is valid", () => {
    for (const sample of ['{"a":[1,2,{"b":"\\u00e9\\n"}],"c":-0.5e+10}', "  null ", '"x"', "1e5", "[[],{}]", "{\"a\":1,}", "[1,]", "01", "1.", ".5", "+1", '"\\x"', "nul", "[1 2]", '{"a" 1}', "tru", "NaN", '{"a":1}}', '"\t"']) {
      let valid = true;
      try { JSON.parse(sample); } catch { valid = false; }
      expect([sample, findJsonMistake(sample) === null]).toEqual([sample, valid]);
    }
  });
  it("writes paths that work for odd keys and list items, and counts the tree", () => {
    expect(childPath("$", "name")).toBe("$.name");
    expect(childPath("$.items", 3)).toBe("$.items[3]");
    expect(childPath("$", "first name")).toBe("$['first name']");
    expect(childPath("$", "it's")).toBe("$['it\\'s']");
    expect(jsonStats(parseJsonLossless('{"a":[1,{"b":2}],"c":"x"}'))).toEqual({ values: 6, keys: 3, depth: 3 });
    expect(jsonStats(parseJsonLossless("5"))).toEqual({ values: 1, keys: 0, depth: 0 });
  });
  it("gives the same place in every tool that reads JSON", async () => {
    const bad = '{\n  "a": 1,\n}';
    const place = "Line 3, column 1: There is a comma before this closing brace with no entry after it.";
    const none = {} as never;
    expect(refusal(await (await import("../json-minifier/engine")).run(bad, none, ctx))).toBe(`Invalid JSON. ${place}`);
    expect(refusal(await (await import("../json-to-base64/engine")).run(bad, none, ctx))).toBe(`Invalid JSON. ${place}`);
    expect(refusal(await (await import("../json-flatten/engine")).run(bad, none, ctx))).toBe(`Invalid JSON. ${place}`);
    expect(refusal(await (await import("../json-to-yaml/engine")).run(bad, none, ctx))).toBe(`Invalid JSON. ${place}`);
    expect(text(await (await import("../json-validator/engine")).run(bad, none, ctx))).toBe(`❌ Invalid JSON\n\n${place}`);
    expect(refusal(await (await import("../json-to-table/engine")).run(bad, { format: "text" } as never, ctx))).toBe(`This is not valid JSON. ${place}`);
  });
});

describe("svg path and polygon", () => {
  it("writes the checked path with parsed colours and refuses markup in the path", () => {
    expect(svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, path: "M 0 0 L 10 10", stroke: "red", strokeWidth: 1.5, width: 20, height: 10 }))
      .toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10" width="20" height="10">\n  <path d="M 0 0 L 10 10" fill="none" stroke="#ff0000" stroke-width="1.5" />\n</svg>');
    expect(() => svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, path: 'M 0 0" onload="alert(1)' })).toThrow("Path data cannot contain");
    expect(() => svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, stroke: '#fff" onload="x' })).toThrow();
    expect(() => svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, strokeWidth: 0 })).toThrow("nothing would be drawn");
    expect(svgPath({ ...DEFAULT_SVG_PATH_OPTIONS, path: "M 0 0 Z", strokeWidth: 0, filled: true, fill: "#00f" })).toContain('fill="#0000ff" />');
  });
  it("puts a square's corners where geometry says", () => {
    const o = { ...DEFAULT_SVG_POLYGON_OPTIONS, sides: 4, rotation: 45, radius: 100, strokeWidth: 0 };
    // Radius 100 at 45 degrees: corners at 100 +- 70.71.
    expect(polygonSvg(o)).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">\n  <polygon points="170.71,29.29 170.71,170.71 29.29,170.71 29.29,29.29" fill="#5b8cff" />\n</svg>');
    expect(polygonClipPath({ ...o, output: "clip-path" })).toBe("clip-path: polygon(100% 0%, 100% 100%, 0% 100%, 0% 0%);");
  });
  it("makes the usual triangle clip-path when stretched and keeps the circle when not", () => {
    const o = { ...DEFAULT_SVG_POLYGON_OPTIONS, sides: 3, output: "clip-path" as const };
    expect(polygonClipPath(o)).toBe("clip-path: polygon(50% 0%, 100% 100%, 0% 100%);");
    expect(polygonClipPath({ ...o, stretch: false })).toBe("clip-path: polygon(50% 0%, 93.3% 75%, 6.7% 75%);");
  });
  it("gives a star twice as many corners, alternating outer and inner", () => {
    const points = polygonPoints({ star: true, sides: 5, inner: 40, rotation: 0 });
    expect(points).toHaveLength(10);
    points.forEach(([x, y], i) => expect(Math.hypot(x, y)).toBeCloseTo(i % 2 ? 0.4 : 1, 10));
    expect(points[0][0]).toBeCloseTo(0, 10);
    expect(points[0][1]).toBeCloseTo(-1, 10);
  });
  it("makes room for the outline and refuses values outside their range", () => {
    expect(polygonSvg({ ...DEFAULT_SVG_POLYGON_OPTIONS, sides: 4, radius: 100, strokeWidth: 10 })).toContain('viewBox="0 0 210 210"');
    expect(() => polygonSvg({ ...DEFAULT_SVG_POLYGON_OPTIONS, sides: 2 })).toThrow("Sides must be a number from 3 to 20.");
    expect(() => polygonSvg({ ...DEFAULT_SVG_POLYGON_OPTIONS, star: true, inner: 100 })).toThrow("Inner size");
    expect(() => polygonSvg({ ...DEFAULT_SVG_POLYGON_OPTIONS, fill: "notacolour" })).toThrow();
  });
});

describe("font pairing", () => {
  it("asks Google Fonts only for weights the font has", () => {
    expect(fontPairCss(DEFAULT_FONT_PAIR_OPTIONS)).toBe([
      "@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400&display=swap');", "",
      ":root {", "  --font-heading: 'Playfair Display', serif;", "  --font-body: 'Inter', sans-serif;", "}", "",
      "body { font-family: var(--font-body); font-weight: 400; font-size: 16px; }",
      "h1, h2, h3 { font-family: var(--font-heading); font-weight: 700; }",
      "h1 { font-size: 48px; }",
    ].join("\n"));
    expect(() => fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "Bebas Neue" })).toThrow("Bebas Neue has no weight 700. Heading weight can be only 400.");
    expect(() => fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "x'); body{display:none} /*" })).toThrow("Choose a font from the list.");
    expect(() => fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "constructor" })).toThrow("Choose a font from the list.");
  });
  it("asks for one family with both weights when heading and body share a font", () => {
    expect(fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "Inter", headingWeight: 800 })).toContain("css2?family=Inter:wght@400;800&display=swap");
    expect(fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "Inter", headingWeight: 400 })).toContain("css2?family=Inter:wght@400&display=swap");
  });
  it("names the fallback family by the kind of font and snaps to the nearest weight", () => {
    expect(fontPairCss({ ...DEFAULT_FONT_PAIR_OPTIONS, heading: "Caveat", body: "IBM Plex Mono" })).toContain("--font-heading: 'Caveat', cursive;\n  --font-body: 'IBM Plex Mono', monospace;");
    expect(nearestWeight("Bebas Neue", 700)).toBe(400);
    expect(nearestWeight("Ubuntu", 600)).toBe(500);
    expect(nearestWeight("Lora", 100)).toBe(400);
    expect(previewUrl("Ubuntu")).toBe("https://fonts.googleapis.com/css2?family=Ubuntu:wght@300;400;500;700&display=swap");
    expect(() => fontsUrl([["Anton", [700]]])).toThrow("Anton has no weight 700");
  });
});

describe("json to excel", () => {
  const convert = async (json: string, name = "data.json") => runJsonToExcel([{ name, bytes: bytes(json) }], {}, ctx);
  const read = async (result: EngineResult) => {
    if ("error" in result) throw new Error(result.error.message);
    const { XLSX, book } = await openWorkbook({ name: "out.xlsx", bytes: result.data });
    return Object.fromEntries(book.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json(book.Sheets[n], { header: 1, raw: true, defval: null })]));
  };
  it("keeps codes, long numbers, nested values and formula-like text", async () => {
    const result = await convert('[{"code":"007","id":12345678901234567890,"n":1.5,"ok":true,"address":{"city":"Oslo"},"tags":["a","b"],"f":"=1+1"},{"code":"008","extra":null,"__proto__":"kept"}]');
    const sheets = await read(result);
    expect(sheets.Sheet1).toEqual([
      ["code", "id", "n", "ok", "address.city", "tags", "f", "extra", "__proto__"],
      ["007", "12345678901234567890", 1.5, true, "Oslo", '["a","b"]', "=1+1", null, null],
      ["008", null, null, null, null, null, null, null, "kept"],
    ]);
    if ("error" in result) throw new Error();
    expect(result.files?.[0].name).toBe("data.xlsx");
    expect(result.stats.note).toBe("2 rows in 1 sheet, 9 columns, 1 number too long for a number cell kept as text so no digit is lost");
    const { book } = await openWorkbook({ name: "out.xlsx", bytes: result.data });
    expect(book.Sheets.Sheet1.G2.f).toBeUndefined();
    expect(book.Sheets.Sheet1.G2.t).toBe("s");
  });
  it("makes one sheet per list in an object of lists", async () => {
    const sheets = await read(await convert('{"people":[{"n":"A"}],"pets":[{"n":"B"},{"n":"C"}]}'));
    expect(Object.keys(sheets)).toEqual(["people", "pets"]);
    expect(sheets.pets).toEqual([["n"], ["B"], ["C"]]);
  });
  it("refuses invalid JSON with the place of the mistake, empty lists and non-text", async () => {
    expect(refusal(await convert('[{"a":1},]'))).toBe("data.json is not valid JSON. Line 1, column 10: There is a comma before this closing bracket with no value after it.");
    expect(refusal(await convert("[]"))).toContain("empty");
    expect(refusal(await convert("5"))).toContain("must be a list or an object");
    expect(refusal(await runJsonToExcel([{ name: "x.json", bytes: new Uint8Array([0xff, 0xfe, 0x00]) }], {}, ctx))).toContain("not UTF-8 text");
  });
});

const px = (r: number, g: number, b: number, a = 255): Raster => ({ width: 1, height: 1, data: new Uint8ClampedArray([r, g, b, a]) });

describe("colour vision simulation", () => {
  it("leaves greys and see-through values alone for every type", () => {
    for (const type of VISION_TYPES) {
      for (const v of [0, 64, 128, 200, 255]) expect([type, ...simulate(px(v, v, v, 77), { type }).data]).toEqual([type, v, v, v, 77]);
      const m = VISION[type].matrix;
      for (const row of [0, 3, 6]) expect(m[row] + m[row + 1] + m[row + 2]).toBeCloseTo(1, 5);
    }
  });
  it("mixes in linear light: pure red under protanopia", () => {
    // Linear red 1 gives linear (0.152286, 0.114503, below 0); back to sRGB that is 109, 95, 0.
    const srgb = (c: number) => Math.round(255 * (1.055 * Math.pow(c, 1 / 2.4) - 0.055));
    expect([...simulate(px(255, 0, 0), { type: "protanopia" }).data]).toEqual([srgb(0.152286), srgb(0.114503), 0, 255]);
    expect(srgb(0.152286)).toBe(109);
  });
  it("turns colours to their brightness for total colour blindness and makes red and green alike for red-green types", () => {
    const grey = simulate(px(0, 255, 0), { type: "achromatopsia" }).data;
    expect(grey[0]).toBe(grey[1]);
    expect(grey[1]).toBe(grey[2]);
    expect(grey[0]).toBe(220);
    const red = simulate(px(200, 60, 60), { type: "deuteranopia" }).data, green = simulate(px(60, 160, 60), { type: "deuteranopia" }).data;
    expect(Math.abs(red[0] - red[1])).toBeLessThan(Math.abs(200 - 60) / 2);
    expect(Math.abs(green[0] - green[1])).toBeLessThan(Math.abs(160 - 60) / 2);
    expect(() => simulate(px(1, 2, 3), { type: "x" as never })).toThrow("Choose a kind of colour vision.");
  });
});

describe("picture watermark", () => {
  it("sizes the text by the picture's width and places it by percentages", () => {
    expect(watermarkPlan({ ...WATERMARK, text: "  Draft ", size: 10, x: 25, y: 75, opacity: 50, angle: -30, color: "red" }, 2000, 1000))
      .toEqual({ text: "Draft", fontPx: 200, x: 500, y: 750, angle: -30, repeat: false, color: { r: 255, g: 0, b: 0 }, alpha: 0.5 });
    expect(watermarkPlan(WATERMARK, 360, 100).fontPx / 360).toBe(watermarkPlan(WATERMARK, 3600, 1000).fontPx / 3600);
  });
  it("blends only where the text is and leaves other pixels byte for byte", () => {
    const raster: Raster = { width: 3, height: 1, data: new Uint8ClampedArray([10, 20, 30, 255, 100, 100, 100, 255, 7, 8, 9, 3]) };
    const out = blendMask(raster, new Uint8ClampedArray([0, 255, 0]), { color: { r: 255, g: 255, b: 255 }, alpha: 0.5 });
    expect([...out.data]).toEqual([10, 20, 30, 255, 178, 178, 178, 255, 7, 8, 9, 3]);
    // On a fully see-through pixel the text shows at its own opacity.
    expect([...blendMask(px(0, 0, 0, 0), new Uint8ClampedArray([255]), { color: { r: 200, g: 100, b: 0 }, alpha: 0.4 }).data]).toEqual([200, 100, 0, 102]);
  });
  it("hands the plan to the text drawer and refuses unusable settings", () => {
    let seen: unknown;
    stamp(makeRaster(40, 20), { ...WATERMARK, size: 25 }, (w, h, plan) => { seen = [w, h, plan.fontPx, plan.text]; return new Uint8ClampedArray(w * h); });
    expect(seen).toEqual([40, 20, 10, "SAMPLE"]);
    const none = () => new Uint8ClampedArray(1);
    expect(() => stamp(px(0, 0, 0), { ...WATERMARK, text: "  " }, none)).toThrow("Enter the watermark text first.");
    expect(() => stamp(px(0, 0, 0), { ...WATERMARK, opacity: 0 }, none)).toThrow("Opacity");
    expect(() => stamp(px(0, 0, 0), { ...WATERMARK, color: "#ffffff80" }, none)).toThrow("solid text colour");
    expect(() => stamp(px(0, 0, 0), { ...WATERMARK, text: "x".repeat(101) }, none)).toThrow("at most 100");
  });
});

describe("svg to pixels", () => {
  const svg = (attrs: string) => `<?xml version="1.0"?>\n<!-- c -->\n<svg xmlns="http://www.w3.org/2000/svg" ${attrs}><rect width="1" height="1"/></svg>`;
  it("reads the size an SVG states", () => {
    expect(readSvgSize(svg('width="120" height="80"'))).toMatchObject({ width: 120, height: 80, from: "size" });
    expect(readSvgSize(svg('width="1in" height="0.5in"'))).toMatchObject({ width: 96, height: 48 });
    expect(readSvgSize(svg('viewBox="0 0 24 12"'))).toEqual({ width: 24, height: 12, from: "viewBox", viewBox: true });
    expect(readSvgSize(svg('width="100%" height="100%" viewBox="0,0,50,100"'))).toMatchObject({ width: 50, height: 100, from: "viewBox" });
    expect(readSvgSize(svg('width="48" viewBox="0 0 24 12"'))).toMatchObject({ width: 48, height: 24, from: "size" });
    expect(readSvgSize(svg(""))).toEqual({ width: 300, height: 150, from: "default", viewBox: false });
    expect(() => readSvgSize("<html></html>")).toThrow("no <svg> element");
  });
  it("keeps the shape when a width is asked and refuses oversized results", () => {
    expect(targetSize({ width: 24, height: 12, from: "viewBox", viewBox: true }, 0)).toEqual({ width: 24, height: 12 });
    expect(targetSize({ width: 24, height: 12, from: "viewBox", viewBox: true }, 1024)).toEqual({ width: 1024, height: 512 });
    expect(targetSize({ width: 0.4, height: 0.2, from: "size", viewBox: false }, 0)).toEqual({ width: 1, height: 1 });
    expect(() => targetSize({ width: 10, height: 10, from: "size", viewBox: false }, 16384)).toThrow("million pixels");
    expect(() => targetSize({ width: 10, height: 10, from: "size", viewBox: false }, 20000)).toThrow("Width");
  });
  const codec: PixelCodec = { decode: async () => makeRaster(1, 1), encode: async (r, mime) => bytes(`${mime}:${r.width}x${r.height}:${[...r.data.slice(0, 4)]}`) };
  const clear: SvgRasterizer = async (_s, _n, w, h) => makeRaster(w, h);
  it("converts at the asked size, keeps see-through areas in PNG and fills them in JPG", async () => {
    const file = [{ name: "logo.svg", bytes: bytes(svg('viewBox="0 0 24 12"')) }];
    const png = await runSvgConvert(file, { width: 48, quality: 92, background: "#ffffff" }, ctx, "png", { rasterize: clear, codec });
    if ("error" in png) throw new Error(png.error.message);
    expect(png.files?.[0].name).toBe("logo.png");
    expect(new TextDecoder().decode(png.data)).toBe("image/png:48x24:0,0,0,0");
    expect(png.stats.note).toBe("SVG to PNG, 48 x 24, see-through areas kept");
    const jpg = await runSvgConvert(file, { width: 0, quality: 80, background: "#102030" }, ctx, "jpg", { rasterize: clear, codec });
    if ("error" in jpg) throw new Error(jpg.error.message);
    expect(new TextDecoder().decode(jpg.data)).toBe("image/jpeg:24x12:16,32,48,255");
    expect(jpg.stats.note).toBe("SVG to JPG, 24 x 12, size taken from the viewBox because the SVG states no width and height, see-through areas laid over #102030, quality 80");
  });
  it("refuses files that are not SVG, whatever their name", async () => {
    const png = (await encodePng({ width: 1, height: 1, data: new Uint8ClampedArray(4) })).bytes;
    expect(refusal(await runSvgConvert([{ name: "fake.svg", bytes: png }], { width: 0, quality: 92, background: "#fff" }, ctx, "png", { rasterize: clear, codec }))).toBe("fake.svg is a PNG file, not an SVG, whatever its name says. Use Image Converter for other types.");
    expect(refusal(await runSvgConvert([{ name: "a.svg", bytes: bytes("hello") }], { width: 0, quality: 92, background: "#fff" }, ctx, "png", { rasterize: clear, codec }))).toBe("a.svg is not an SVG picture.");
    expect(refusal(await runSvgConvert([{ name: "a.svg", bytes: bytes(svg("")) }], { width: 0, quality: 92, background: "#ffffff80" }, ctx, "jpg", { rasterize: clear, codec }))).toContain("must be solid");
  });
});

describe("favicon check", () => {
  it("reports type, size and whether the picture is square and large enough", async () => {
    const wide = await runFavicon([{ name: "icon.png", bytes: (await encodePng({ width: 24, height: 16, data: new Uint8ClampedArray(24 * 16 * 4) })).bytes }], {}, ctx);
    if ("error" in wide || !wide.report) throw new Error("no report");
    const rows = Object.fromEntries(wide.report.rows);
    expect(rows["Real file type"]).toBe("PNG");
    expect(rows["Pixel size"]).toBe("24 x 16");
    expect(rows.Square).toContain("No.");
    expect(rows["Sharp in a browser tab (32 pixels or more)"]).toContain("No: only 16 pixels");
    const big = await runFavicon([{ name: "icon.png", bytes: (await encodePng({ width: 192, height: 192, data: new Uint8ClampedArray(192 * 192 * 4) })).bytes }], {}, ctx);
    if ("error" in big || !big.report) throw new Error("no report");
    const bigRows = Object.fromEntries(big.report.rows);
    expect([bigRows.Square, bigRows["Sharp in a browser tab (32 pixels or more)"], bigRows["Sharp as a phone home screen icon (180 pixels or more)"]]).toEqual(["Yes", "Yes", "Yes"]);
    const vector = await runFavicon([{ name: "icon.svg", bytes: bytes('<svg xmlns="http://www.w3.org/2000/svg"/>') }], {}, ctx);
    if ("error" in vector || !vector.report) throw new Error("no report");
    expect(Object.fromEntries(vector.report.rows)["Pixel size"]).toContain("sharp at every size");
    expect(refusal(await runFavicon([{ name: "notes.txt", bytes: bytes("hello") }], {}, ctx))).toContain("not a picture type");
  });
});

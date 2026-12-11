// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cssIdent, cssLength, iterationCount, numberBetween, trackSize } from "./cssValues";
import { checkPathData } from "./svgPathData";
import { DEFAULT_FLEX_OPTIONS, DEFAULT_FLEX_ITEM, flexCss } from "../flexbox-playground/engine";
import { DEFAULT_GRID_OPTIONS, GRID_PRESETS, gridAreaNames, gridContainer, gridCss } from "../css-grid-generator/engine";
import { BEZIER_PRESETS, bezierCss, bezierKeyword, bezierProgress, bezierValue } from "../bezier-easing-visualizer/engine";
import { DEFAULT_FILTER_OPTIONS, filterCss, filterValue } from "../css-filter-generator/engine";
import { DEFAULT_GLASS_OPTIONS, glassCss } from "../glassmorphism-generator/engine";
import { DEFAULT_NEUMORPH_OPTIONS, neumorphDeclarations } from "../neumorphism-generator/engine";
import { DEFAULT_SCROLLBAR_OPTIONS, scrollbarCss } from "../css-scrollbar-styler/engine";
import { CLIP_PRESETS, DEFAULT_CLIP_PATH_OPTIONS, clipPathValue } from "../css-clip-path-generator/engine";
import { DEFAULT_RESET_OPTIONS, RESET_SECTIONS, resetCss } from "../css-reset-generator/engine";
import { describeNth, nthCss, nthPositions, ordinal, parseNth } from "../nth-child-visualizer/engine";
import { ANIMATION_PRESETS, DEFAULT_ANIMATION_OPTIONS, animationCss, animationFrames } from "../css-animation-generator/engine";
import { DEFAULT_TIMELINE_OPTIONS, timelineCss } from "../css-keyframe-timeline/engine";
import { DEFAULT_GRADIENT_ANIMATOR_OPTIONS, animatedGradientValue, gradientAnimatorCss } from "../css-gradient-animator/engine";
import { DEFAULT_CARD_OPTIONS, cardContrast, cardCss, run as runCard } from "../css-card-generator/engine";

const INJECTION = "x{}body{display:none}";
const ctx = { signal: new AbortController().signal, onProgress: () => undefined, logger: { info: () => undefined, warn: () => undefined, error: () => undefined } };

describe("shared CSS value readers", () => {
  it("refuses a number out of range or with too many decimals instead of changing it", () => {
    expect(numberBetween(1.25, "x", 0, 2, 2)).toBe(1.25);
    expect(() => numberBetween(1.255, "x", 0, 2, 2)).toThrow(/at most 2 decimal places/);
    expect(() => numberBetween(3, "x", 0, 2)).toThrow(/from 0 to 2/);
    expect(() => numberBetween(Number.NaN, "x", 0, 2)).toThrow();
  });
  it("accepts only names and sizes that are safe to print as CSS", () => {
    expect(cssIdent(" slide-in ", "Name")).toBe("slide-in");
    for (const bad of [INJECTION, "", "2fast", "none", "a b", "--x", "a;b"]) expect(() => cssIdent(bad, "Name")).toThrow();
    expect(cssLength("1.5REM", "Basis")).toBe("1.5rem");
    for (const bad of ["12", "calc(1px)", "10px;color:red", "url(x)"]) expect(() => cssLength(bad, "Basis")).toThrow();
    expect(iterationCount(" Infinite ")).toBe("infinite");
    expect(iterationCount("2.5")).toBe("2.5");
    for (const bad of ["0", "-1", "many", "1;"]) expect(() => iterationCount(bad)).toThrow();
  });
  it("reads grid track sizes and refuses anything else", () => {
    expect(["1fr", "240px", "auto", "min-content", "20%", "MinMax( 100px ,1fr )", "fit-content(300px)", "0"].map((t) => trackSize(t, "Column 1"))).toEqual(["1fr", "240px", "auto", "min-content", "20%", "minmax(100px, 1fr)", "fit-content(300px)", "0"]);
    for (const bad of ["", "1", "1 fr", "minmax(1fr, 100px)", "repeat(3, 1fr)", "100px; color: red", INJECTION]) expect(() => trackSize(bad, "Column 1")).toThrow(/Column 1/);
  });
});

describe("SVG path data", () => {
  it("accepts path commands and numbers and refuses anything that could leave the attribute", () => {
    expect(checkPathData(" M 10 80 C 40 10, 65 10, 95 80\n S 150 150, 180 80 z ")).toBe("M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80 z");
    expect(checkPathData("m1e-3-.5a5,5 0 1,0 10,0")).toBe("m1e-3-.5a5,5 0 1,0 10,0");
    expect(() => checkPathData('M 0 0" onload="alert(1)')).toThrow(/cannot contain "\""/);
    expect(() => checkPathData("M 0 0 <script>")).toThrow(/cannot contain "<"/);
    expect(() => checkPathData("L 10 10")).toThrow(/must start with a move command/);
    expect(() => checkPathData("  ")).toThrow(/Enter path data/);
  });
});

describe("flexbox and grid", () => {
  it("writes the container and only items that differ from the defaults", () => {
    expect(flexCss(DEFAULT_FLEX_OPTIONS)).toBe(".container {\n  display: flex;\n  flex-direction: row;\n  flex-wrap: wrap;\n  justify-content: flex-start;\n  align-items: stretch;\n  align-content: stretch;\n  gap: 8px;\n}");
    const css = flexCss({ ...DEFAULT_FLEX_OPTIONS, wrap: "nowrap", gap: 0, items: [DEFAULT_FLEX_ITEM, { grow: 1, shrink: 0, basis: "200px", alignSelf: "center", order: -1 }] });
    expect(css).not.toContain("align-content");
    expect(css).toContain("gap: 0;");
    expect(css).toContain(".container > :nth-child(2) {\n  flex-grow: 1;\n  flex-shrink: 0;\n  flex-basis: 200px;\n  align-self: center;\n  order: -1;\n}");
    expect(css).not.toContain(":nth-child(1)");
    expect(() => flexCss({ ...DEFAULT_FLEX_OPTIONS, items: [{ ...DEFAULT_FLEX_ITEM, basis: "red;}" }] })).toThrow(/Item 1 basis/);
    expect(() => flexCss({ ...DEFAULT_FLEX_OPTIONS, justify: "left; color: red" })).toThrow();
  });
  it("writes a grid with named areas and one rule per area", () => {
    const [, holyGrail] = GRID_PRESETS[0];
    const options = { ...DEFAULT_GRID_OPTIONS, ...holyGrail, rowGap: 8, columnGap: 16 };
    expect(gridCss(options)).toBe('.grid {\n  display: grid;\n  grid-template-columns: 1fr 3fr 1fr;\n  grid-template-rows: 80px 1fr 60px;\n  grid-template-areas:\n    "header header header"\n    "nav main aside"\n    "footer footer footer";\n  gap: 8px 16px;\n  justify-items: stretch;\n  align-items: stretch;\n}\n\n.header {\n  grid-area: header;\n}\n\n.nav {\n  grid-area: nav;\n}\n\n.main {\n  grid-area: main;\n}\n\n.aside {\n  grid-area: aside;\n}\n\n.footer {\n  grid-area: footer;\n}');
    expect(gridAreaNames(options)).toEqual(["header", "nav", "main", "aside", "footer"]);
    expect(Object.fromEntries(gridContainer(options, true))["grid-template-areas"]).toBe('"header header header" "nav main aside" "footer footer footer"');
    expect(gridCss(DEFAULT_GRID_OPTIONS)).toContain("gap: 12px;");
  });
  it("refuses an area map CSS would throw away", () => {
    const base = { ...DEFAULT_GRID_OPTIONS, columns: ["1fr", "1fr"], rows: ["1fr", "1fr"] };
    expect(() => gridCss({ ...base, areas: "a a\na b\nc c" })).toThrow(/3 lines but the grid has 2 rows/);
    expect(() => gridCss({ ...base, areas: "a a a\nb b b" })).toThrow(/names 3 cells but the grid has 2 columns/);
    expect(() => gridCss({ ...base, areas: "a a\na b" })).toThrow(/"a" is not one rectangle/);
    expect(() => gridCss({ ...base, areas: "a b\nb a" })).toThrow(/not one rectangle/);
    expect(() => gridCss({ ...base, areas: 'a "b\nc d' })).toThrow(/cannot be used in CSS/);
    expect(gridCss({ ...base, areas: "a .\na b" })).toContain('"a ."\n    "a b"');
    expect(() => gridCss({ ...base, columns: ["1fr", "wide"] })).toThrow(/Column 2/);
  });
});

describe("easing, filter, glass, soft shadow, scrollbar, clip path", () => {
  it("writes cubic-bezier and works out progress like a browser", () => {
    const ease = BEZIER_PRESETS[0][1], linear = BEZIER_PRESETS[4][1], inOut = BEZIER_PRESETS[3][1];
    expect(bezierValue(ease)).toBe("cubic-bezier(0.25, 0.1, 0.25, 1)");
    expect(bezierKeyword(ease)).toBe("ease");
    expect(bezierProgress(linear, 0.3)).toBeCloseTo(0.3, 6);
    expect(bezierProgress(inOut, 0.5)).toBeCloseTo(0.5, 6);
    expect(bezierProgress(ease, 0.5)).toBeCloseTo(0.8024, 3);
    expect(bezierProgress(ease, 0)).toBe(0);
    expect(bezierProgress(ease, 1)).toBe(1);
    expect(() => bezierValue({ ...ease, x1: 1.2 })).toThrow(/x1 must be a number from 0 to 1/);
    expect(() => bezierValue({ ...ease, x2: -0.1 })).toThrow(/x2/);
    const back = bezierCss(BEZIER_PRESETS[5][1]);
    expect(back).toContain("transition-timing-function: cubic-bezier(0.68, -0.55, 0.27, 1.55);");
    expect(back).toMatch(/Overshoots the end/);
    expect(back).toMatch(/Starts by moving backwards/);
    expect(bezierCss(ease)).toContain("Same curve as the keyword ease.");
  });
  it("leaves neutral filters out and keeps a fixed order", () => {
    expect(filterValue(DEFAULT_FILTER_OPTIONS)).toBe("none");
    expect(filterCss({ ...DEFAULT_FILTER_OPTIONS, sepia: 15, blur: 2.5, hueRotate: 90, opacity: 0 })).toBe(".filtered {\n  filter: blur(2.5px) hue-rotate(90deg) opacity(0%) sepia(15%);\n}");
    expect(() => filterValue({ ...DEFAULT_FILTER_OPTIONS, contrast: 301 })).toThrow(/Contrast must be a number from 0 to 300/);
  });
  it("writes the glass effect with the prefixed line first", () => {
    expect(glassCss(DEFAULT_GLASS_OPTIONS)).toBe(".glass {\n  background: rgba(255, 255, 255, 0.15);\n  -webkit-backdrop-filter: blur(20px) saturate(150%);\n  backdrop-filter: blur(20px) saturate(150%);\n  border: 1px solid rgba(255, 255, 255, 0.2);\n  border-radius: 20px;\n}");
    const plain = glassCss({ ...DEFAULT_GLASS_OPTIONS, tint: "navy", blur: 0, saturation: 100, borderWidth: 0, radius: 0 });
    expect(plain).toBe(".glass {\n  background: rgba(0, 0, 128, 0.15);\n}");
    expect(() => glassCss({ ...DEFAULT_GLASS_OPTIONS, tint: "#12" })).toThrow();
  });
  it("builds soft shadows from the background colour", () => {
    const flat = Object.fromEntries(neumorphDeclarations(DEFAULT_NEUMORPH_OPTIONS));
    expect(flat.background).toBe("#e0e5ec");
    expect(flat["box-shadow"]).toMatch(/^15px 15px 30px #[0-9a-f]{6}, -15px -15px 30px #[0-9a-f]{6}$/);
    const pressed = Object.fromEntries(neumorphDeclarations({ ...DEFAULT_NEUMORPH_OPTIONS, shape: "pressed" }));
    expect(pressed["box-shadow"].match(/inset /g)).toHaveLength(2);
    const weak = Object.fromEntries(neumorphDeclarations({ ...DEFAULT_NEUMORPH_OPTIONS, strength: 5 }))["box-shadow"];
    expect(weak).not.toBe(flat["box-shadow"]);
    expect(Object.fromEntries(neumorphDeclarations({ ...DEFAULT_NEUMORPH_OPTIONS, shape: "convex" })).background).toMatch(/^linear-gradient\(145deg, #/);
    expect(() => neumorphDeclarations({ ...DEFAULT_NEUMORPH_OPTIONS, background: "rgba(0,0,0,0.5)" })).toThrow(/solid colour/);
  });
  it("keeps the standard scrollbar properties away from browsers that read the webkit rules", () => {
    const css = scrollbarCss({ ...DEFAULT_SCROLLBAR_OPTIONS, thumb: "red" });
    const [before, inside] = css.split("@supports not selector(::-webkit-scrollbar) {");
    expect(before).not.toContain("scrollbar-color");
    expect(before).not.toContain("scrollbar-width");
    expect(inside).toContain("  .scrollable {\n    scrollbar-width: auto;\n    scrollbar-color: #ff0000 #0b1220;\n  }");
    expect(before).toContain(".scrollable::-webkit-scrollbar-thumb {\n  background: #ff0000;\n  border-radius: 8px;\n  border: 2px solid #0b1220;\n}");
    expect(scrollbarCss({ ...DEFAULT_SCROLLBAR_OPTIONS, width: 8, border: 0 })).toContain("scrollbar-width: thin;");
    expect(() => scrollbarCss({ ...DEFAULT_SCROLLBAR_OPTIONS, width: 8, border: 4 })).toThrow(/less than half the width/);
    expect(() => scrollbarCss({ ...DEFAULT_SCROLLBAR_OPTIONS, track: "red; } body { display: none" })).toThrow();
  });
  it("writes clip paths in their shortest form", () => {
    expect(clipPathValue(DEFAULT_CLIP_PATH_OPTIONS)).toBe("polygon(50% 0%, 0% 100%, 100% 100%)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, points: "0% 0%\n100% 0%\n 50%   100% " })).toBe("polygon(0% 0%, 100% 0%, 50% 100%)");
    for (const [, points] of CLIP_PRESETS) expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, points })).toBe(`polygon(${points})`);
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "circle" })).toBe("circle(50%)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "circle", radius: 30, centerX: 25 })).toBe("circle(30% at 25% 50%)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "ellipse" })).toBe("ellipse(40% 50%)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "inset" })).toBe("inset(10%)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "inset", top: 5, right: 20, bottom: 5, left: 20, round: 12 })).toBe("inset(5% 20% round 12px)");
    expect(clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "inset", top: 1, right: 2, bottom: 3, left: 4 })).toBe("inset(1% 2% 3% 4%)");
    expect(() => clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, shape: "inset", top: 60, bottom: 40 })).toThrow(/hides everything/);
    expect(() => clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, points: "50 0, 0 100, 100 100" })).toThrow(/Point 1 .* two percentages/);
    expect(() => clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, points: "50% 0%, 0% 100%" })).toThrow(/at least 3 points/);
    expect(() => clipPathValue({ ...DEFAULT_CLIP_PATH_OPTIONS, points: "50% 0%, 0% 100%, 1% 1%); } body { display:none" })).toThrow();
  });
});

describe("reset and nth-child", () => {
  it("prints the chosen sections, long or short", () => {
    const only = (...keys: string[]) => Object.fromEntries(RESET_SECTIONS.map((section) => [section.key, keys.includes(section.key)]));
    expect(resetCss({ sections: only("lists", "tables"), minify: false })).toBe("/* Lists */\nul, ol {\n  list-style: none;\n}\n\n/* Tables */\ntable {\n  border-collapse: collapse;\n  border-spacing: 0;\n}");
    expect(resetCss({ sections: only("boxModel", "lists"), minify: true })).toBe("*,*::before,*::after{box-sizing:border-box}*{margin:0;padding:0}ul,ol{list-style:none}");
    expect(resetCss({ sections: only("motion"), minify: true })).toBe("@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0.01ms!important;animation-iteration-count:1!important;transition-duration:0.01ms!important;scroll-behavior:auto!important}}");
    expect(resetCss({ sections: only("motion"), minify: false })).toContain("@media (prefers-reduced-motion: no-preference) {\n  html {\n    scroll-behavior: smooth;\n  }\n}");
    expect(resetCss(DEFAULT_RESET_OPTIONS).match(/\/\* /g)).toHaveLength(RESET_SECTIONS.length);
    expect(() => resetCss({ sections: only(), minify: false })).toThrow(/at least one section/);
  });
  it("reads :nth formulas the way CSS does", () => {
    const positions = (formula: string, count = 10, kind = "nth-child") => nthPositions({ formula, count, kind });
    expect(positions("odd")).toEqual([1, 3, 5, 7, 9]);
    expect(positions("EVEN")).toEqual([2, 4, 6, 8, 10]);
    expect(positions("3n+1")).toEqual([1, 4, 7, 10]);
    expect(positions("3n + 1")).toEqual([1, 4, 7, 10]);
    expect(positions("2n-1")).toEqual([1, 3, 5, 7, 9]);
    expect(positions("-n+3")).toEqual([1, 2, 3]);
    expect(positions("n+8")).toEqual([8, 9, 10]);
    expect(positions("+n")).toHaveLength(10);
    expect(positions("5")).toEqual([5]);
    expect(positions("0n+5")).toEqual([5]);
    expect(positions("0")).toEqual([]);
    expect(positions("-2n+7")).toEqual([1, 3, 5, 7]);
    expect(positions("2", 5, "nth-last-child")).toEqual([4]);
    expect(positions("-n+2", 5, "nth-last-of-type")).toEqual([4, 5]);
    expect(parseNth(" 2N + 1 ").text).toBe("2n+1");
    expect(parseNth("-n-0").text).toBe("-n");
    for (const bad of ["", "+ 3n", "2n+", "n n", "2x+1", "1.5n", "3n+1) { } body { display: none", "odd even"]) expect(() => parseNth(bad)).toThrow();
  });
  it("describes a formula in words with correct ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
    expect(describeNth(parseNth("odd"))).toBe("Matches the 1st item and every 2nd item after it.");
    expect(describeNth(parseNth("3n"))).toBe("Matches the 3rd item and every 3rd item after it.");
    expect(describeNth(parseNth("3n-1"))).toBe("Matches the 2nd item and every 3rd item after it.");
    expect(describeNth(parseNth("n"))).toBe("Matches every item.");
    expect(describeNth(parseNth("n+4"))).toBe("Matches the 4th item and every item after it.");
    expect(describeNth(parseNth("-n+3"))).toBe("Matches the first 3 items.");
    expect(describeNth(parseNth("-2n+7"))).toBe("Matches the 7th item and every 2nd item before it.");
    expect(describeNth(parseNth("0"))).toMatch(/Matches nothing/);
    expect(describeNth(parseNth("-n"))).toMatch(/Matches nothing/);
    expect(describeNth(parseNth("21"), true)).toBe("Matches only the 21st item counted from the end.");
    expect(nthCss({ formula: "3n+1", count: 8, kind: "nth-child" })).toBe("/*\n * Matches the 1st item and every 3rd item after it.\n * Of 8 items it matches 3: 1, 4, 7\n */\nli:nth-child(3n+1) {\n  /* your styles */\n}");
  });
});

describe("animations, animated gradient and card", () => {
  it("prints a preset with the shortest animation line and a reduced-motion rule", () => {
    expect(animationCss(DEFAULT_ANIMATION_OPTIONS)).toBe("@keyframes fade-in-up {\n  0% {\n    transform: translateY(30px);\n    opacity: 0;\n  }\n  100% {\n    transform: translateY(0);\n    opacity: 1;\n  }\n}\n\n.element {\n  animation: fade-in-up 1s ease both;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .element {\n    animation: none;\n  }\n}");
    const css = animationCss({ ...DEFAULT_ANIMATION_OPTIONS, preset: "heart-beat", duration: 1.5, delay: 0.25, easing: "ease-in-out", iterations: "Infinite", direction: "alternate", fill: "none", reducedMotion: false });
    expect(css).toContain("  0%, 28%, 70%, 100% {\n    transform: scale(1);\n  }\n  14%, 42% {\n    transform: scale(1.3);\n  }");
    expect(css).toContain("animation: heart-beat 1.5s ease-in-out 0.25s infinite alternate;");
    expect(css).not.toContain("prefers-reduced-motion");
    for (const bad of [{ iterations: "1; } body { display: none" }, { preset: "constructor" }, { easing: "steps(2); color: red" }, { duration: 0 }]) expect(() => animationCss({ ...DEFAULT_ANIMATION_OPTIONS, ...bad })).toThrow();
  });
  it("gives every preset ordered frames from start to end", () => {
    for (const preset of Object.keys(ANIMATION_PRESETS)) {
      const frames = animationFrames({ ...DEFAULT_ANIMATION_OPTIONS, preset });
      expect(frames[0].offset, preset).toBe(0);
      expect(frames[frames.length - 1].offset, preset).toBe(1);
      expect(frames.map((frame) => frame.offset), preset).toEqual([...frames.map((frame) => frame.offset)].sort((a, b) => a - b));
      expect(new Set(frames.map((frame) => frame.offset)).size, preset).toBe(frames.length);
    }
  });
  it("writes keyframes in time order and refuses unsafe names and clashing positions", () => {
    const [start, end] = DEFAULT_TIMELINE_OPTIONS.frames;
    const css = timelineCss({ ...DEFAULT_TIMELINE_OPTIONS, frames: [end, { ...start, at: 50, color: "rgb(16, 185, 129)", opacity: 0.5 }, start] });
    expect(css).toBe("@keyframes my-animation {\n  0% {\n    transform: translate(0, 0) rotate(0) scale(1);\n    opacity: 1;\n    background-color: #5b8cff;\n  }\n  50% {\n    transform: translate(0, 0) rotate(0) scale(1);\n    opacity: 0.5;\n    background-color: #10b981;\n  }\n  100% {\n    transform: translate(150px, 0) rotate(360deg) scale(1.2);\n    opacity: 1;\n    background-color: #ec4899;\n  }\n}\n\n.element {\n  animation: my-animation 2s ease infinite alternate;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .element {\n    animation: none;\n  }\n}");
    expect(() => timelineCss({ ...DEFAULT_TIMELINE_OPTIONS, name: INJECTION })).toThrow(/cannot be used in CSS/);
    expect(() => timelineCss({ ...DEFAULT_TIMELINE_OPTIONS, frames: [start, { ...end, at: 0 }] })).toThrow(/Two keyframes are at 0%/);
    expect(() => timelineCss({ ...DEFAULT_TIMELINE_OPTIONS, frames: [start] })).toThrow(/2 to 10 keyframes/);
    expect(() => timelineCss({ ...DEFAULT_TIMELINE_OPTIONS, frames: [start, { ...end, color: "nope" }] })).toThrow();
  });
  it("reads each gradient colour on its own, so rgb() with commas works", () => {
    expect(animatedGradientValue({ ...DEFAULT_GRADIENT_ANIMATOR_OPTIONS, colors: ["rgb(255, 0, 0)", "navy"], angle: 90 })).toBe("linear-gradient(90deg, #ff0000, #000080)");
    expect(() => animatedGradientValue({ ...DEFAULT_GRADIENT_ANIMATOR_OPTIONS, colors: ["red", "bluu"] })).toThrow(/^Colour 2: /);
    expect(() => animatedGradientValue({ ...DEFAULT_GRADIENT_ANIMATOR_OPTIONS, colors: ["red"] })).toThrow(/2 to 6 colours/);
    const css = gradientAnimatorCss(DEFAULT_GRADIENT_ANIMATOR_OPTIONS);
    expect(css).toContain("background: linear-gradient(135deg, #ff6b6b, #4ecdc4, #45b7d1, #96ceb4);\n  background-size: 400% 400%;\n  animation: gradient-shift 15s ease infinite;");
    expect(css).toContain("  50% {\n    background-position: 100% 50%;\n  }");
    expect(css).toContain("@media (prefers-reduced-motion: reduce) {\n  .animated-gradient {\n    animation: none;\n  }\n}");
  });
  it("writes a card from read values and states the measured contrast", async () => {
    expect(cardContrast({ ...DEFAULT_CARD_OPTIONS, text: "black", background: "white" })).toBe("Text on background contrast: 21.00:1 (WCAG AAA).");
    expect(cardContrast({ ...DEFAULT_CARD_OPTIONS, text: "#777777" })).toMatch(/4\.47:1 \(WCAG AA for large text only\)/);
    expect(cardContrast({ ...DEFAULT_CARD_OPTIONS, background: "rgba(255,255,255,0.5)" })).toMatch(/not measured/);
    const css = cardCss({ ...DEFAULT_CARD_OPTIONS, hoverLift: false, border: true, shadow: "none", radius: 0 });
    expect(css).toContain(".card {\n  background: #ffffff;\n  color: #1f2937;\n  border-radius: 0;\n  padding: 24px;\n  border: 1px solid rgba(31, 41, 55, 0.2);\n}");
    expect(css).not.toContain(":hover");
    expect(cardCss(DEFAULT_CARD_OPTIONS)).toContain(".card:hover {\n  transform: translateY(-4px);\n  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);\n}");
    const refused = await runCard("", { ...DEFAULT_CARD_OPTIONS, background: "white; } body { display: none" }, ctx);
    expect(refused).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    const ok = await runCard("", DEFAULT_CARD_OPTIONS, ctx);
    expect(ok).toMatchObject({ ok: true });
  });
});

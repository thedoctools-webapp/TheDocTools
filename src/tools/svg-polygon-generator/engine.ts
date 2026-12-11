import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { cssColor, parseColor } from "../shared/colorMath";
import { cssNumber, numberBetween } from "../shared/cssValues";

export interface SvgPolygonOptions {
  star: boolean; sides: number; radius: number; inner: number; rotation: number;
  fill: string; stroke: string; strokeWidth: number; output: "svg" | "clip-path"; stretch: boolean;
}
export const DEFAULT_SVG_POLYGON_OPTIONS: SvgPolygonOptions = { star: false, sides: 6, radius: 150, inner: 50, rotation: 0, fill: "#5b8cff", stroke: "#0b1220", strokeWidth: 2, output: "svg", stretch: true };

const two = (value: number) => cssNumber(Number(value.toFixed(2)));

/** Corner points on a circle of radius 1 around 0,0, starting at the top and going clockwise. A star alternates between the circle and the inner circle. */
export function polygonPoints(options: Pick<SvgPolygonOptions, "star" | "sides" | "inner" | "rotation">): [number, number][] {
  const sides = numberBetween(options.sides, options.star ? "Points" : "Sides", 3, 20);
  const rotation = numberBetween(options.rotation, "Rotation", 0, 360, 1);
  const inner = options.star ? numberBetween(options.inner, "Inner size", 5, 95) / 100 : 1;
  const count = options.star ? sides * 2 : sides;
  return Array.from({ length: count }, (_, i) => {
    const r = options.star && i % 2 === 1 ? inner : 1;
    const angle = ((360 / count) * i + rotation - 90) * (Math.PI / 180);
    return [r * Math.cos(angle), r * Math.sin(angle)] as [number, number];
  });
}

/** The shape as an SVG file. The drawing is exactly as large as the shape and its outline, which has rounded corners so it never pokes outside. */
export function polygonSvg(options: SvgPolygonOptions): string {
  const points = polygonPoints(options);
  const radius = numberBetween(options.radius, "Radius", 10, 1000);
  const strokeWidth = numberBetween(options.strokeWidth, "Outline width", 0, 50, 1);
  const fill = cssColor(parseColor(options.fill));
  const stroke = cssColor(parseColor(options.stroke));
  const size = two(radius * 2 + strokeWidth), centre = radius + strokeWidth / 2;
  const list = points.map(([x, y]) => `${two(centre + radius * x)},${two(centre + radius * y)}`).join(" ");
  const outline = strokeWidth === 0 ? "" : ` stroke="${stroke}" stroke-width="${cssNumber(strokeWidth)}" stroke-linejoin="round"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">\n  <polygon points="${list}" fill="${fill}"${outline} />\n</svg>`;
}

/** The shape as a CSS clip-path in percentages of the box it is applied to. Stretched, the shape touches all four edges of the box. */
export function polygonClipPath(options: SvgPolygonOptions): string {
  const points = polygonPoints(options);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = options.stretch ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [-1, 1, -1, 1];
  const list = points.map(([x, y]) => `${two(((x - minX) / (maxX - minX)) * 100)}% ${two(((y - minY) / (maxY - minY)) * 100)}%`).join(", ");
  return `clip-path: polygon(${list});`;
}

export function polygonCode(options: SvgPolygonOptions): string {
  if (options.output === "svg") return polygonSvg(options);
  if (options.output === "clip-path") return polygonClipPath(options);
  throw new InvalidTextInput("Choose SVG or CSS clip-path.");
}

export function run(_input: string, options: SvgPolygonOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => polygonCode({ ...DEFAULT_SVG_POLYGON_OPTIONS, ...options }), ctx, { working: "Drawing the shape", done: "Shape ready", failed: "Shape" });
}

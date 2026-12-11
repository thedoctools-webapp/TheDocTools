import type { EngineContext } from "../types";
import { cssNumber, numberBetween, printRule, runGenerator } from "../shared/cssValues";

export const FILTERS = [
  { key: "blur", css: "blur", unit: "px", neutral: 0, min: 0, max: 50, label: "Blur in px (0 to 50)" },
  { key: "brightness", css: "brightness", unit: "%", neutral: 100, min: 0, max: 300, label: "Brightness in % (0 to 300)" },
  { key: "contrast", css: "contrast", unit: "%", neutral: 100, min: 0, max: 300, label: "Contrast in % (0 to 300)" },
  { key: "grayscale", css: "grayscale", unit: "%", neutral: 0, min: 0, max: 100, label: "Grayscale in % (0 to 100)" },
  { key: "hueRotate", css: "hue-rotate", unit: "deg", neutral: 0, min: 0, max: 360, label: "Hue turn in degrees (0 to 360)" },
  { key: "invert", css: "invert", unit: "%", neutral: 0, min: 0, max: 100, label: "Invert in % (0 to 100)" },
  { key: "opacity", css: "opacity", unit: "%", neutral: 100, min: 0, max: 100, label: "Opacity in % (0 to 100)" },
  { key: "saturate", css: "saturate", unit: "%", neutral: 100, min: 0, max: 300, label: "Saturation in % (0 to 300)" },
  { key: "sepia", css: "sepia", unit: "%", neutral: 0, min: 0, max: 100, label: "Sepia in % (0 to 100)" },
] as const;
export type FilterKey = (typeof FILTERS)[number]["key"];
export type FilterOptions = Record<FilterKey, number>;
export const DEFAULT_FILTER_OPTIONS = Object.fromEntries(FILTERS.map((filter) => [filter.key, filter.neutral])) as FilterOptions;
export const FILTER_PRESETS: ReadonlyArray<readonly [string, Partial<FilterOptions>]> = [
  ["Vivid", { contrast: 120, saturate: 125, brightness: 115 }], ["Black and white", { grayscale: 100, contrast: 110, brightness: 110 }],
  ["High contrast", { saturate: 110, contrast: 150 }], ["Warm", { contrast: 110, saturate: 110, sepia: 15 }], ["No filter", {}],
];

/** Filters are applied in the order written; a setting left at its neutral value is left out. */
export function filterValue(options: FilterOptions): string {
  const parts: string[] = [];
  for (const filter of FILTERS) {
    const value = numberBetween(options[filter.key], filter.label.replace(/ in .*| \(.*/, ""), filter.min, filter.max, filter.key === "blur" ? 1 : 0);
    if (value !== filter.neutral) parts.push(`${filter.css}(${cssNumber(value)}${filter.unit})`);
  }
  return parts.join(" ") || "none";
}

export const filterCss = (options: FilterOptions) => printRule(".filtered", [["filter", filterValue(options)]]);
export const run = (_input: string, options: FilterOptions, ctx: EngineContext) => runGenerator(filterCss, DEFAULT_FILTER_OPTIONS, options, ctx, "filter");

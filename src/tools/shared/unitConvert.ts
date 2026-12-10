import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "./textTransform";

export type UnitKind = "length" | "weight" | "temperature" | "area" | "speed" | "time" | "data";
export interface UnitDef { id: string; name: string; factor: number; note?: string }
export interface UnitOptions { kind: UnitKind; value: string; from: string; to: string }

const DATA_NOTE = "KB, MB, GB, TB and PB count in thousands. Use KiB, MiB, GiB, TiB or PiB for steps of 1,024.";
const unit = (id: string, name: string, factor: number, note?: string): UnitDef => ({ id, name, factor, note });

/** Factors are the size of one unit in the kind's base unit, from the exact legal definitions (1 in = 25.4 mm, 1 lb = 453.59237 g). */
export const UNIT_TABLES: Record<UnitKind, { label: string; base: string; units: UnitDef[]; defaults: [string, string] }> = {
  length: { label: "Length", base: "m", defaults: ["m", "ft"], units: [
    unit("nm", "nanometers", 1e-9), unit("µm", "micrometers", 1e-6), unit("mm", "millimeters", 0.001), unit("cm", "centimeters", 0.01), unit("m", "meters", 1), unit("km", "kilometers", 1000),
    unit("in", "inches", 0.0254), unit("ft", "feet", 0.3048), unit("yd", "yards", 0.9144), unit("mi", "miles", 1609.344), unit("nmi", "nautical miles", 1852),
  ] },
  weight: { label: "Weight", base: "g", defaults: ["kg", "lb"], units: [
    unit("mg", "milligrams", 0.001), unit("g", "grams", 1), unit("kg", "kilograms", 1000), unit("tonne", "tonnes (metric tons)", 1e6),
    unit("oz", "ounces", 28.349523125), unit("lb", "pounds", 453.59237), unit("st", "stone", 6350.29318),
    unit("ton", "US short tons", 907184.74, "ton is the US short ton (2,000 lb). Use tonne for 1,000 kg or long ton for 2,240 lb."),
    unit("long ton", "UK long tons", 1016046.9088, "long ton is the UK ton (2,240 lb)."),
  ] },
  area: { label: "Area", base: "m²", defaults: ["m²", "ft²"], units: [
    unit("mm²", "square millimeters", 1e-6), unit("cm²", "square centimeters", 1e-4), unit("m²", "square meters", 1), unit("ha", "hectares", 1e4), unit("km²", "square kilometers", 1e6),
    unit("in²", "square inches", 0.00064516), unit("ft²", "square feet", 0.09290304), unit("yd²", "square yards", 0.83612736), unit("acre", "acres", 4046.8564224), unit("mi²", "square miles", 2589988.110336),
  ] },
  speed: { label: "Speed", base: "m/s", defaults: ["km/h", "mph"], units: [
    unit("m/s", "meters per second", 1), unit("km/h", "kilometers per hour", 1 / 3.6), unit("mph", "miles per hour", 0.44704), unit("knot", "knots", 1852 / 3600), unit("ft/s", "feet per second", 0.3048),
  ] },
  time: { label: "Time", base: "s", defaults: ["hr", "min"], units: [
    unit("ms", "milliseconds", 0.001), unit("s", "seconds", 1), unit("min", "minutes", 60), unit("hr", "hours", 3600), unit("day", "days", 86400), unit("week", "weeks", 604800),
    unit("month", "months of 30 days", 2592000, "A month is counted as 30 days."), unit("year", "years of 365 days", 31536000, "A year is counted as 365 days."),
  ] },
  data: { label: "Data storage", base: "B", defaults: ["MB", "GB"], units: [
    unit("bit", "bits", 0.125), unit("B", "bytes", 1),
    unit("KB", "kilobytes", 1e3, DATA_NOTE), unit("MB", "megabytes", 1e6, DATA_NOTE), unit("GB", "gigabytes", 1e9, DATA_NOTE), unit("TB", "terabytes", 1e12, DATA_NOTE), unit("PB", "petabytes", 1e15, DATA_NOTE),
    unit("KiB", "kibibytes", 2 ** 10), unit("MiB", "mebibytes", 2 ** 20), unit("GiB", "gibibytes", 2 ** 30), unit("TiB", "tebibytes", 2 ** 40), unit("PiB", "pebibytes", 2 ** 50),
  ] },
  // Temperature is not a simple multiple; factor is unused and the formulas below apply.
  temperature: { label: "Temperature", base: "°C", defaults: ["°C", "°F"], units: [unit("°C", "Celsius", 1), unit("°F", "Fahrenheit", 1), unit("K", "Kelvin", 1)] },
};

export const UNIT_KINDS = Object.keys(UNIT_TABLES) as UnitKind[];
export const defaultUnitOptions = (kind: UnitKind): UnitOptions => ({ kind, value: "1", from: UNIT_TABLES[kind].defaults[0], to: UNIT_TABLES[kind].defaults[1] });

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
const GROUPED = /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/;

/** Reads the number as typed. A comma is accepted only as a thousands separator, never guessed to be a decimal point. */
export function readNumber(text: string): number {
  const typed = text.trim().replace(/\u2212/g, "-");
  if (typed === "") throw new InvalidTextInput("Type a value to convert.");
  const plain = GROUPED.test(typed) ? typed.replace(/,/g, "") : typed;
  if (!NUMBER.test(plain)) throw new InvalidTextInput(typed.includes(",") ? `"${typed}" is not clear. Use a point for decimals, for example 1.5, and commas only between groups of three digits.` : `"${typed}" is not a number.`);
  const value = Number(plain);
  if (!Number.isFinite(value)) throw new InvalidTextInput("That number is too large to convert.");
  return value;
}

const FORMAT = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 12 });
/** Twelve significant digits: enough to show exact definitions, short enough to hide binary rounding noise. */
export function formatAmount(value: number): string {
  if (value !== 0 && (Math.abs(value) < 1e-9 || Math.abs(value) >= 1e21)) return value.toExponential(11).replace(/\.?0+e/, "e").replace("e+", "e");
  const text = FORMAT.format(value);
  return text === "-0" ? "0" : text;
}

const ABSOLUTE_ZERO_C = -273.15;
function toCelsius(value: number, from: string): number { return from === "°F" ? (value - 32) * 5 / 9 : from === "K" ? value + ABSOLUTE_ZERO_C : value; }
function fromCelsius(celsius: number, to: string): number { return to === "°F" ? celsius * 9 / 5 + 32 : to === "K" ? celsius - ABSOLUTE_ZERO_C : celsius; }

function find(kind: UnitKind, id: string): UnitDef {
  const found = UNIT_TABLES[kind].units.find((entry) => entry.id === id);
  if (!found) throw new InvalidTextInput(`"${id}" is not a ${UNIT_TABLES[kind].label.toLowerCase()} unit in this tool. Choose one of: ${UNIT_TABLES[kind].units.map((entry) => entry.id).join(", ")}.`);
  return found;
}

/** The converted number, before formatting. */
export function convertValue(kind: UnitKind, value: number, from: string, to: string): number {
  const source = find(kind, from), target = find(kind, to);
  if (kind === "temperature") {
    const celsius = toCelsius(value, from);
    // A hair of tolerance so 0 K itself is accepted after floating-point arithmetic.
    if (celsius < ABSOLUTE_ZERO_C - 1e-9) throw new InvalidTextInput("That is below absolute zero (-273.15 °C, -459.67 °F, 0 K). No temperature can be lower.");
    return from === to ? value : fromCelsius(celsius, to);
  }
  return from === to ? value : (value * source.factor) / target.factor;
}

export function convertReport(options: UnitOptions): string {
  if (!UNIT_TABLES[options.kind]) throw new InvalidTextInput("Choose what to convert first.");
  const value = readNumber(options.value);
  const table = UNIT_TABLES[options.kind];
  const source = find(options.kind, options.from), target = find(options.kind, options.to);
  const result = convertValue(options.kind, value, options.from, options.to);
  const others = table.units.filter((entry) => entry.id !== options.from && entry.id !== options.to)
    .map((entry) => `  ${formatAmount(convertValue(options.kind, value, options.from, entry.id))} ${entry.id} (${entry.name})`);
  const notes = [...new Set([source.note, target.note].filter(Boolean))];
  return [
    `${formatAmount(value)} ${source.id} = ${formatAmount(result)} ${target.id}`,
    ...(others.length ? ["", "The same amount in other units:", ...others] : []),
    "",
    [...notes, "Results show up to 12 significant digits."].join(" "),
  ].join("\n");
}

export function run(_input: string, options: UnitOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => convertReport(options), ctx, { working: "Converting", done: "Conversion ready", failed: "Unit conversion" });
}

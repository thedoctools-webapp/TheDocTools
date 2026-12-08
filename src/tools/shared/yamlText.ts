import type { EngineContext, EngineResult } from "../types";
import { throwIfAborted } from "../types";
import { JsonNumber, readNumber, stringifyJsonLossless } from "./jsonText";

export type YamlParse = { ok: true; value: unknown } | { ok: false; message: string };

/** Parses one YAML document locally. The library is loaded only when a YAML tool runs. */
export async function parseYamlText(input: string): Promise<YamlParse> {
  const yaml = await import("js-yaml");
  // Plain decimal numbers too long for the browser's number type keep their written digits (JsonNumber)
  // instead of being rounded; every other YAML type resolves as the library does by default.
  type YamlType = InstanceType<typeof yaml.Type>;
  // The published typings omit the built-in `types` map that the library exports.
  const types = (yaml as unknown as { types: Record<"null" | "bool" | "int" | "float" | "timestamp" | "merge" | "binary" | "omap" | "pairs" | "set", YamlType> }).types;
  const { int, float } = types;
  const exactNumber = (base: YamlType, plain: RegExp) => new yaml.Type((base as unknown as { tag: string }).tag, {
    kind: "scalar",
    resolve: (data: unknown) => base.resolve(data),
    construct: (data: string) => {
      const value = base.construct(data) as number;
      const text = data.replace(/^\+/, "").replace(/^(-?)0+(?=\d)/, "$1");
      if (!plain.test(text)) return value;
      const read = readNumber(text);
      return read instanceof JsonNumber && !read.exact ? read : value;
    },
  });
  const schema = yaml.FAILSAFE_SCHEMA.extend({
    implicit: [types.null, types.bool, exactNumber(int, /^-?\d+$/), exactNumber(float, /^-?\d+\.\d+$/), types.timestamp, types.merge],
    explicit: [types.binary, types.omap, types.pairs, types.set],
  });
  try {
    return { ok: true, value: yaml.load(input, { schema }) };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The YAML could not be parsed." };
  }
}

/** JSON text for a parsed YAML value; dates become ISO strings and non-finite numbers become null. */
export function yamlValueToJson(value: unknown): string {
  return stringifyJsonLossless(value === undefined ? null : value, 2);
}

/** Shared progress, cancel and error contract for the YAML tools. */
export async function runYamlTool(
  input: string,
  ctx: EngineContext,
  label: string,
  build: (parsed: YamlParse) => EngineResult<string> | { output: string; note?: string },
): Promise<EngineResult<string>> {
  try {
    throwIfAborted(ctx.signal);
    if (!input.trim()) return { ok: false, error: { code: "invalid_input", message: "Enter some YAML first." } };
    ctx.onProgress(20, "Reading YAML");
    const parsed = await parseYamlText(input);
    throwIfAborted(ctx.signal);
    const built = build(parsed);
    if ("ok" in built) return built;
    ctx.onProgress(100, built.note ?? "Done");
    const encoder = new TextEncoder();
    return { ok: true, data: built.output, stats: { bytesIn: encoder.encode(input).byteLength, bytesOut: encoder.encode(built.output).byteLength, itemsIn: 1, itemsOut: 1, note: built.note } };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return { ok: false, error: { code: "cancelled", message: `${label} was cancelled.` } };
    ctx.logger.error(`${label} failed`, error);
    return { ok: false, error: { code: "processing_failed", message: "Could not process this YAML. Please try again." } };
  }
}

import { JsonNumber, parseJsonLossless, jsonMistakeText } from "./jsonText";
import { InvalidTextInput } from "./textTransform";

type JsonObject = Record<string, unknown>;

const isPlainObject = (value: unknown): value is JsonObject => typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof JsonNumber);

/** Parses JSON and requires an object at the top level; reports problems as user-fixable input. */
export function parseJsonObject(input: string): JsonObject {
  if (!input.trim()) throw new InvalidTextInput("Enter a JSON object first.");
  let parsed: unknown;
  try {
    parsed = parseJsonLossless(input);
  } catch (error) {
    throw new InvalidTextInput(`Invalid JSON. ${jsonMistakeText(input) ?? (error instanceof Error ? error.message : "It could not be read.")}`);
  }
  if (!isPlainObject(parsed)) throw new InvalidTextInput("The top level must be a JSON object, for example {\"name\": \"value\"}.");
  return parsed;
}

/** Flattens nested objects into dot-notation keys. Arrays and empty objects are kept as values. */
export function flattenJson(value: JsonObject): JsonObject {
  const entries: [string, unknown][] = [];
  const walk = (node: JsonObject, prefix: string) => {
    for (const [key, child] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (isPlainObject(child) && Object.keys(child).length > 0) walk(child, path);
      else entries.push([path, child]);
    }
  };
  walk(value, "");
  return Object.fromEntries(entries);
}

/** Lists every key path, parents before children. Arrays are not descended into. */
export function extractJsonKeys(value: JsonObject): string[] {
  const keys: string[] = [];
  const walk = (node: JsonObject, prefix: string) => {
    for (const [key, child] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      keys.push(path);
      if (isPlainObject(child)) walk(child, path);
    }
  };
  walk(value, "");
  return keys;
}

/** Builds a percent-encoded query string; nested values use bracket keys and null becomes an empty value. */
export function jsonToQueryString(value: JsonObject): string {
  const params = new URLSearchParams();
  const walk = (node: unknown, key: string) => {
    if (node === null) params.append(key, "");
    else if (typeof node === "object" && !(node instanceof JsonNumber)) {
      for (const [childKey, child] of Object.entries(node as JsonObject)) walk(child, `${key}[${childKey}]`);
    } else params.append(key, String(node));
  };
  for (const [key, child] of Object.entries(value)) walk(child, key);
  const query = params.toString();
  return query ? `?${query}` : "";
}

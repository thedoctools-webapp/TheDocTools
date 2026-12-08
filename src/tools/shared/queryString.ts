import { JsonNumber, parseJsonLossless } from "./jsonText";
import { InvalidTextInput } from "./textTransform";

/** Parses a URL or query string into JSON; repeated keys become arrays. */
export function parseQueryString(input: string): string {
  let query = input.trim();
  const hash = query.indexOf("#");
  if (hash >= 0) query = query.slice(0, hash);
  const mark = query.indexOf("?");
  if (mark >= 0) query = query.slice(mark + 1);
  else if (/^[a-z][a-z\d+.-]*:\/\//i.test(query)) query = "";
  if (!query) throw new InvalidTextInput("No query string found. Paste a URL with ?key=value or the query on its own.");
  try { decodeURIComponent(query.replace(/\+/g, " ")); } catch { throw new InvalidTextInput("The query string contains invalid percent encoding."); }
  const entries = new Map<string, string | string[]>();
  for (const [key, value] of new URLSearchParams(query)) {
    const current = entries.get(key);
    entries.set(key, current === undefined ? value : Array.isArray(current) ? [...current, value] : [current, value]);
  }
  return JSON.stringify(Object.fromEntries(entries), null, 2);
}

const scalar = (key: string, value: unknown): string => {
  if (value === null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value instanceof JsonNumber) return String(value);
  throw new InvalidTextInput(`"${key}" has a nested value. Use text, numbers, true/false, null, or a list of those.`);
};

/** Builds a query string from a flat JSON object; arrays repeat the key. */
export function buildQueryString(input: string): string {
  let value: unknown;
  try { value = parseJsonLossless(input); } catch { throw new InvalidTextInput("Input must be valid JSON, for example {\"page\": 2}."); }
  if (!value || typeof value !== "object" || Array.isArray(value) || value instanceof JsonNumber) throw new InvalidTextInput("Input must be a JSON object of keys and values.");
  const params = new URLSearchParams();
  for (const [key, entry] of Object.entries(value)) {
    if (Array.isArray(entry)) entry.forEach((item) => params.append(key, scalar(key, item)));
    else params.append(key, scalar(key, entry));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

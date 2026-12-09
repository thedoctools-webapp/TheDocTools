import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

const DEFAULT_PORTS: Record<string, string> = { "http:": "80", "https:": "443", "ws:": "80", "wss:": "443", "ftp:": "21" };

/** Decodes one query part; a broken percent escape is shown as written rather than failing the whole address. */
function decodePart(part: string): string {
  try { return decodeURIComponent(part.replace(/\+/g, " ")); } catch { return part; }
}

export interface UrlParts {
  scheme: string; username: string; password: string; host: string; port: string; portIsDefault: boolean;
  path: string; query: string; fragment: string; origin: string; parameters: [string, string][];
}

export function parseUrl(input: string): UrlParts {
  const text = input.trim();
  if (text === "") throw new InvalidTextInput("Enter a web address first.");
  if (/\s/.test(text)) throw new InvalidTextInput("Enter one web address without spaces or line breaks.");
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) throw new InvalidTextInput("Start the address with its scheme, for example https://example.com/page.");
  let url: URL;
  try { url = new URL(text); } catch { throw new InvalidTextInput("This is not a valid web address. Check the host name and any special characters."); }
  const parameters = url.search.length > 1
    ? url.search.slice(1).split("&").filter((pair) => pair !== "").map((pair): [string, string] => {
      const at = pair.indexOf("=");
      return at === -1 ? [decodePart(pair), ""] : [decodePart(pair.slice(0, at)), decodePart(pair.slice(at + 1))];
    })
    : [];
  return {
    scheme: url.protocol.replace(/:$/, ""), username: url.username, password: url.password, host: url.hostname,
    port: url.port || DEFAULT_PORTS[url.protocol] || "", portIsDefault: url.port === "",
    path: url.pathname, query: url.search, fragment: url.hash, origin: url.origin === "null" ? "" : url.origin, parameters,
  };
}

const orNone = (value: string) => (value === "" ? "(none)" : value);

export function urlReport(input: string): string {
  const p = parseUrl(input);
  const lines = [
    `Scheme: ${p.scheme}`,
    `Host: ${orNone(p.host)}`,
    `Port: ${p.port === "" ? "(none)" : p.portIsDefault ? `${p.port} (default for ${p.scheme})` : p.port}`,
    `Path: ${orNone(p.path)}`,
    `Query: ${orNone(p.query)}`,
    `Fragment: ${orNone(p.fragment)}`,
    `Origin: ${orNone(p.origin)}`,
  ];
  if (p.username !== "" || p.password !== "") lines.splice(1, 0, `Username: ${orNone(p.username)}`, `Password: ${orNone(p.password)}`);
  if (p.parameters.length > 0) lines.push("", `Query parameters (${p.parameters.length}):`, ...p.parameters.map(([key, value], index) => `${index + 1}. ${key} = ${value}`));
  return lines.join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, urlReport, ctx, { working: "Reading the address", done: "Parts ready", failed: "URL parsing" });
}

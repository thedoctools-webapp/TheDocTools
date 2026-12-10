import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
export type HttpMethod = (typeof METHODS)[number];
/** Everything is typed into the options; nothing is sent anywhere. */
export interface HttpRequestOptions { method: HttpMethod; url: string; headers: string; body: string }
export const DEFAULT_OPTIONS: HttpRequestOptions = { method: "GET", url: "", headers: "", body: "" };

export interface RequestHeader { name: string; value: string }

// The characters RFC 9110 allows in a header name.
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Reads "Name: value" lines. A line break or other control character in a value would start a new header, so it is refused. */
export function readHeaders(text: string): RequestHeader[] {
  const headers: RequestHeader[] = [];
  text.split(/\r\n|\r|\n/).forEach((line, index) => {
    if (line.trim() === "") return;
    const colon = line.indexOf(":");
    if (colon < 1) throw new InvalidTextInput(`Header line ${index + 1} needs the form "Name: value".`);
    const name = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!HEADER_NAME.test(name)) throw new InvalidTextInput(`Header line ${index + 1}: "${name}" is not a valid header name. Names use letters, digits and hyphens, with no spaces.`);
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) throw new InvalidTextInput(`Header line ${index + 1}: the value holds a control character.`);
    headers.push({ name, value });
  });
  return headers;
}

/** One argument for a POSIX shell (bash, zsh, sh): single quotes stop every expansion, and a quote inside is written as '\''. */
export function shellQuote(text: string): string {
  return `'${text.replace(/'/g, "'\\''")}'`;
}

const has = (headers: RequestHeader[], name: string) => headers.some((header) => header.name.toLowerCase() === name);

export function buildRequest(options: HttpRequestOptions): string {
  const method = options.method;
  if (!METHODS.includes(method)) throw new InvalidTextInput("Choose a request method.");
  const typed = options.url.trim();
  if (typed === "") throw new InvalidTextInput("Enter the address to request, for example https://api.example.com/users.");
  let url: URL;
  try { url = new URL(typed); } catch { throw new InvalidTextInput("This is not a complete web address. Start it with https:// or http://."); }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new InvalidTextInput("Only http:// and https:// addresses can be requested.");
  const headers = readHeaders(options.headers);
  const body = options.body;
  const hasBody = body !== "";
  const bodyBytes = new TextEncoder().encode(body).byteLength;
  const notes: string[] = [];
  if (hasBody && (method === "GET" || method === "HEAD")) notes.push(`A ${method} request with a body is unusual: fetch refuses it and many servers ignore the body.`);
  if (hasBody && !has(headers, "content-type")) notes.push("No Content-Type header is set. curl will send application/x-www-form-urlencoded and fetch will send text/plain;charset=UTF-8; add the header to say what the body is.");
  if (url.username || url.password) notes.push("The address holds a user name or password. curl accepts that; fetch refuses such addresses, so use an Authorization header there.");
  if (url.hash) notes.push("The part after # is never sent to the server.");

  // curl: --data-raw sends the body as typed (plain -d would read a file when the body starts with @).
  const curl = ["curl"];
  if (method === "HEAD") curl.push("--head");
  else if (method !== "GET" || hasBody) curl.push(`-X ${method}`);
  curl.push(shellQuote(url.href));
  for (const header of headers) curl.push(`-H ${shellQuote(header.value === "" ? `${header.name};` : `${header.name}: ${header.value}`)}`);
  if (hasBody) curl.push(`--data-raw ${shellQuote(body)}`);

  // fetch: a list of pairs keeps headers that are given more than once.
  const names = headers.map((header) => header.name.toLowerCase());
  const repeated = new Set(names).size !== names.length;
  const init: string[] = [`  method: ${JSON.stringify(method)},`];
  if (headers.length > 0) {
    init.push(repeated
      ? `  headers: [\n${headers.map((header) => `    [${JSON.stringify(header.name)}, ${JSON.stringify(header.value)}],`).join("\n")}\n  ],`
      : `  headers: {\n${headers.map((header) => `    ${JSON.stringify(header.name)}: ${JSON.stringify(header.value)},`).join("\n")}\n  },`);
  }
  if (hasBody) init.push(`  body: ${JSON.stringify(body)},`);
  const fetchCode = `const response = await fetch(${JSON.stringify(url.href)}, {\n${init.join("\n")}\n});`;

  // The request as it travels: the address is split into the request line and the Host header, and the body length is counted in bytes.
  const raw = [`${method} ${url.pathname}${url.search} HTTP/1.1`];
  if (!has(headers, "host")) raw.push(`Host: ${url.host}`);
  for (const header of headers) raw.push(`${header.name}: ${header.value}`);
  if (hasBody && !has(headers, "content-length") && !has(headers, "transfer-encoding")) raw.push(`Content-Length: ${bodyBytes}`);
  const message = `${raw.join("\n")}\n\n${body}`;

  return [
    "# curl (bash, zsh and other POSIX shells)", curl.join(curl.length <= 2 ? " " : " \\\n  "), "",
    "# JavaScript fetch", fetchCode, "",
    "# HTTP/1.1 message (each line ends with CR LF when sent)", message,
    ...(notes.length > 0 ? ["", "# Notes", ...notes.map((note) => `- ${note}`)] : []),
  ].join("\n");
}

export function run(_input: string, options: HttpRequestOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  const merged = { ...DEFAULT_OPTIONS, ...options };
  return runTextTransform(merged.url, () => buildRequest(merged), ctx, { working: "Building the request", done: "Request ready", failed: "Request builder" });
}

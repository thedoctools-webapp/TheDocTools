import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface MimeOptions { query: string }
export const DEFAULT_MIME_OPTIONS: MimeOptions = { query: "" };

const UNOFFICIAL = "Widely used, but not a registered type.";
/** extension, media type, optional note. One extension may have one type; a type may have several extensions. */
const TYPES: ReadonlyArray<readonly [string, string, string?]> = [
  ["html", "text/html"], ["htm", "text/html"], ["css", "text/css"], ["js", "text/javascript", "text/javascript is the current standard; application/javascript is obsolete."], ["mjs", "text/javascript"],
  ["txt", "text/plain"], ["csv", "text/csv"], ["tsv", "text/tab-separated-values"], ["md", "text/markdown"], ["ics", "text/calendar"], ["vcf", "text/vcard"], ["vtt", "text/vtt"],
  ["json", "application/json"], ["jsonld", "application/ld+json"], ["xml", "application/xml", "text/xml is also valid."], ["xhtml", "application/xhtml+xml"], ["yaml", "application/yaml"], ["yml", "application/yaml"],
  ["pdf", "application/pdf"], ["rtf", "application/rtf"], ["sql", "application/sql"], ["wasm", "application/wasm"], ["webmanifest", "application/manifest+json"], ["atom", "application/atom+xml"], ["rss", "application/rss+xml"], ["epub", "application/epub+zip"],
  ["zip", "application/zip"], ["gz", "application/gzip"], ["tar", "application/x-tar", UNOFFICIAL], ["7z", "application/x-7z-compressed", UNOFFICIAL], ["rar", "application/vnd.rar"], ["bz2", "application/x-bzip2", UNOFFICIAL], ["bin", "application/octet-stream", "The general type for any unknown binary file."],
  ["doc", "application/msword"], ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  ["xls", "application/vnd.ms-excel"], ["xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ["ppt", "application/vnd.ms-powerpoint"], ["pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ["odt", "application/vnd.oasis.opendocument.text"], ["ods", "application/vnd.oasis.opendocument.spreadsheet"], ["odp", "application/vnd.oasis.opendocument.presentation"],
  ["jpg", "image/jpeg"], ["jpeg", "image/jpeg"], ["png", "image/png"], ["apng", "image/apng"], ["gif", "image/gif"], ["svg", "image/svg+xml"], ["webp", "image/webp"], ["avif", "image/avif"], ["bmp", "image/bmp"],
  ["tif", "image/tiff"], ["tiff", "image/tiff"], ["heic", "image/heic"], ["heif", "image/heif"], ["jxl", "image/jxl"], ["ico", "image/vnd.microsoft.icon", "image/x-icon is also widely used."], ["psd", "image/vnd.adobe.photoshop"],
  ["mp3", "audio/mpeg"], ["m4a", "audio/mp4"], ["aac", "audio/aac"], ["ogg", "audio/ogg"], ["oga", "audio/ogg"], ["opus", "audio/ogg"], ["flac", "audio/flac"], ["weba", "audio/webm"], ["wav", "audio/wav", "What browsers use; the registered name is audio/vnd.wave."],
  ["mp4", "video/mp4"], ["webm", "video/webm"], ["ogv", "video/ogg"], ["mov", "video/quicktime"], ["mpeg", "video/mpeg"], ["mpg", "video/mpeg"], ["3gp", "video/3gpp"], ["avi", "video/x-msvideo", UNOFFICIAL], ["mkv", "video/matroska", "video/x-matroska is the older, still common name."],
  ["ts", "video/mp2t", "This is the MPEG transport stream type. TypeScript files also end in .ts and have no registered type."],
  ["woff", "font/woff"], ["woff2", "font/woff2"], ["ttf", "font/ttf"], ["otf", "font/otf"], ["eot", "application/vnd.ms-fontobject"],
];

/** Source-code extensions people look up that have no media type of their own. */
const NO_TYPE: Record<string, string> = {
  tsx: "TypeScript JSX", jsx: "JavaScript JSX", py: "Python", rb: "Ruby", go: "Go", rs: "Rust", java: "Java", c: "C", cpp: "C++", h: "C header", php: "PHP", sh: "shell script", vue: "Vue", svelte: "Svelte", scss: "Sass", less: "Less", toml: "TOML", ini: "INI", log: "log", env: "environment",
};

const row = ([extension, type, note]: readonly [string, string, string?]) => `.${extension} = ${type}${note ? `\n  ${note}` : ""}`;

export function findMimeType(query: string): string {
  const text = query.trim().toLowerCase();
  if (text === "") return `${TYPES.length} file extensions and their media types:\n\n${TYPES.map(([extension, type]) => `.${extension} = ${type}`).join("\n")}`;
  const type = text.split(";")[0].trim();
  if (/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+*-]+$/.test(type)) {
    const found = type.endsWith("/*") ? TYPES.filter(([, entry]) => entry.startsWith(type.slice(0, -1))) : TYPES.filter(([, entry]) => entry === type);
    if (found.length === 0) throw new InvalidTextInput(`${type} is not in this tool's list. The list covers common web, document, image, audio, video and font types, not the full registry.`);
    return type.endsWith("/*") ? `${found.length} extensions use a ${type.slice(0, -2)} type:\n\n${found.map(row).join("\n")}` : `${type}\nFile extensions: ${found.map(([extension]) => `.${extension}`).join(", ")}${found[0][2] ? `\n${found[0][2]}` : ""}`;
  }
  const name = text.split(/[\\/]/).pop() ?? text;
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : name;
  if (!/^[a-z0-9]+$/.test(extension)) throw new InvalidTextInput(`"${query.trim()}" is not a file extension or a media type. Type an extension such as png, a file name such as report.pdf, or a type such as image/png.`);
  const found = TYPES.find(([entry]) => entry === extension);
  if (found) return `.${found[0]} = ${found[1]}${found[2] ? `\n${found[2]}` : ""}`;
  if (NO_TYPE[extension]) return `.${extension} has no media type of its own.\n${NO_TYPE[extension]} files are source text. Servers usually send them as text/plain, and browsers do not run them directly.`;
  throw new InvalidTextInput(`.${extension} is not in this tool's list. Servers send unknown files as application/octet-stream. The list covers common web, document, image, audio, video and font types, not the full registry.`);
}

export function run(_input: string, options: MimeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => findMimeType(options?.query ?? ""), ctx, { working: "Looking up", done: "Result ready", failed: "Type lookup" });
}

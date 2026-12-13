// Email to PDF: a saved email (.eml) on PDF pages: subject, sender, recipients, date, the names of attachments
// and the message with its tables, colours and the pictures the email carries inside itself. Attached files and
// pictures that live on the web are not included, and the screen says so.
import type { EngineContext, EngineResult, FileInput } from "../types";
import type { FontLoader } from "../shared/pdfFonts";
import { baseName } from "../shared/officeParts";
import { htmlToBlocks } from "../shared/htmlBlocks";
import { plural } from "../shared/pdfRead";
import { replacedNote, writeTextPdf, type Block, type SheetOptions } from "../shared/textPdf";

export interface Options extends SheetOptions {
  /** formatted: the email's HTML part when it has one. plain: its plain-text part when it has one. */
  body: "formatted" | "plain";
  links: boolean;
}

export class InvalidEmail extends Error { constructor(message: string) { super(message); this.name = "InvalidEmail"; } }

export interface Email { subject: string; from: string; to: string; cc: string; date: string; html?: string; plain?: string; attachments: string[]; /** Pictures the message shows in its text, by their content ID. */ inline: Map<string, Uint8Array> }

const latin1 = (bytes: Uint8Array) => { let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return s; };
const toBytes = (s: string) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff; return b; };

function decodeText(bytes: Uint8Array, charset: string | undefined): string {
  if (charset) { try { return new TextDecoder(charset).decode(bytes); } catch { /* unknown name: fall through */ } }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}
function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, "");
  try { return toBytes(atob(clean.slice(0, clean.length - (clean.length % 4 === 1 ? 1 : 0)))); } catch { throw new InvalidEmail("A part of this email is damaged and cannot be decoded."); }
}
const fromQuotedPrintable = (text: string, header = false) => toBytes((header ? text.replace(/_/g, " ") : text.replace(/=\r?\n/g, "")).replace(/=([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))));

/** A header value as text: raw UTF-8 is read as such, and =?charset?B?...?= words are decoded. */
export function headerText(raw: string): string {
  const plain = decodeText(toBytes(raw), undefined);
  return plain
    .replace(/(\?=)\s+(=\?)/g, "$1$2")
    .replace(/=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=/g, (whole, charset: string, kind: string, data: string) => {
      try { return decodeText(kind.toLowerCase() === "b" ? fromBase64(data) : fromQuotedPrintable(data, true), charset.split("*")[0]); } catch { return whole; }
    })
    .replace(/\s+/g, " ").trim();
}

interface Part { headers: Map<string, string>; body: string }
function splitPart(raw: string): Part {
  const cut = /\r?\n\r?\n/.exec(raw);
  const head = raw.startsWith("\n") || raw.startsWith("\r\n") ? "" : cut ? raw.slice(0, cut.index) : raw;
  const body = head === "" ? raw.replace(/^\r?\n/, "") : cut ? raw.slice(cut.index + cut[0].length) : "";
  const headers = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
    const m = /^([!-9;-~]+):\s*(.*)$/.exec(line);
    if (m && !headers.has(m[1].toLowerCase())) headers.set(m[1].toLowerCase(), m[2]);
  }
  return { headers, body };
}
/** "text/html; charset=utf-8; name=\"a b\"" as its value and parameters. */
export function headerParams(value: string | undefined): { value: string; params: Map<string, string> } {
  const params = new Map<string, string>();
  const [first = "", ...rest] = (value ?? "").match(/(?:[^;"]|"(?:[^"\\]|\\.)*")+/g) ?? [];
  for (const piece of rest) {
    const m = /^\s*([^=\s]+)\s*=\s*(.*?)\s*$/.exec(piece);
    if (!m) continue;
    let v = m[2].startsWith('"') ? m[2].slice(1, m[2].endsWith('"') ? -1 : undefined).replace(/\\(.)/g, "$1") : m[2];
    let key = m[1].toLowerCase();
    if (key.endsWith("*")) { // RFC 2231: charset'language'percent-encoded
      key = key.replace(/\*\d*\*?$|\*$/, "");
      const ext = /^([^']*)'[^']*'(.*)$/.exec(v);
      if (ext) { try { v = decodeText(toBytes(ext[2].replace(/%([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))), ext[1] || undefined); } catch { /* keep as written */ } }
    }
    if (!params.has(key)) params.set(key, v);
  }
  return { value: first.trim().toLowerCase(), params };
}

/** Reads a saved email. Throws InvalidEmail when the file is not one. */
export function readEmail(bytes: Uint8Array, name = "This file"): Email {
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) throw new InvalidEmail(`${name} is an Outlook .msg file, which cannot be read here. In Outlook, save the email as .eml, or type the email in below.`);
  let start = 0;
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
  const top = splitPart(latin1(bytes.subarray(start)).replace(/^(\r?\n)+/, "").replace(/^From [^\n]*\n/, ""));
  if (!["from", "to", "subject", "date", "received", "mime-version", "message-id"].some((h) => top.headers.has(h))) throw new InvalidEmail(`${name} does not look like a saved email (.eml): it has no From, To, Subject or Date line.`);
  const email: Email = { subject: "", from: "", to: "", cc: "", date: "", attachments: [], inline: new Map() };
  for (const key of ["subject", "from", "to", "cc", "date"] as const) email[key] = headerText(top.headers.get(key) ?? "");
  const visit = (part: Part, depth: number) => {
    const type = headerParams(part.headers.get("content-type") ?? "text/plain");
    const disposition = headerParams(part.headers.get("content-disposition"));
    const fileName = disposition.params.get("filename") ?? type.params.get("name");
    if (type.value.startsWith("multipart/")) {
      const boundary = type.params.get("boundary");
      if (!boundary || depth > 20) return;
      const pieces = `\n${part.body}`.split(`\n--${boundary}`);
      for (const piece of pieces.slice(1)) {
        if (piece.startsWith("--")) break;
        visit(splitPart(piece.replace(/^[ \t]*\r?\n/, "")), depth + 1);
      }
      return;
    }
    const isText = type.value === "text/plain" || type.value === "text/html";
    if (disposition.value === "attachment" || !isText) {
      const contentId = (part.headers.get("content-id") ?? "").trim().replace(/^<|>$/g, "");
      if (contentId && type.value.startsWith("image/") && disposition.value !== "attachment") {
        const how = (part.headers.get("content-transfer-encoding") ?? "").trim().toLowerCase();
        try { email.inline.set(contentId, how === "base64" ? fromBase64(part.body) : how === "quoted-printable" ? fromQuotedPrintable(part.body) : toBytes(part.body)); } catch { /* a damaged picture is left out */ }
        return;
      }
      if (fileName) email.attachments.push(headerText(fileName));
      else if (type.value === "message/rfc822") email.attachments.push("Forwarded email");
      else if (disposition.value === "attachment") email.attachments.push(`Unnamed attachment (${type.value})`);
      return;
    }
    const encoding = (part.headers.get("content-transfer-encoding") ?? "").trim().toLowerCase();
    const data = encoding === "base64" ? fromBase64(part.body) : encoding === "quoted-printable" ? fromQuotedPrintable(part.body) : toBytes(part.body);
    const text = decodeText(data, type.params.get("charset"));
    if (type.value === "text/html") email.html ??= text; else email.plain ??= text;
  };
  visit(top, 0);
  return email;
}

const decodeURIComponentSafe = (text: string) => { try { return decodeURIComponent(text); } catch { return text; } };

/** Pure: the email as blocks for the PDF writer. */
export function emailBlocks(email: Email, options: Pick<Options, "body" | "links">): { blocks: Block[]; pictures: number; placed: number; tables: number; used: "formatted" | "plain" | "none" } {
  const blocks: Block[] = [];
  if (email.subject) blocks.push({ kind: "text", runs: [{ text: email.subject, style: "bold" }], scale: 1.45 });
  const field = (label: string, value: string) => { if (value) blocks.push({ kind: "text", runs: [{ text: `${label}: `, style: "bold" }, { text: value, style: "regular" }], gap: 0.25 }); };
  field("From", email.from);
  field("To", email.to);
  field("Cc", email.cc);
  field("Date", email.date);
  if (email.attachments.length) field("Attachments (not included)", email.attachments.join(", "));
  blocks.push({ kind: "rule" });
  const useHtml = email.html !== undefined && (options.body === "formatted" || email.plain === undefined);
  let pictures = 0, placed = 0, tables = 0;
  if (useHtml) {
    const read = htmlToBlocks(email.html!, { links: options.links, picture: (src) => (/^cid:/i.test(src) ? email.inline?.get(decodeURIComponentSafe(src.slice(4))) : undefined) });
    pictures = read.pictures; placed = read.placed; tables = read.tables;
    blocks.push(...read.blocks);
  } else if (email.plain !== undefined) {
    for (const paragraph of email.plain.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
      const text = paragraph.replace(/^\n+|\s+$/g, "");
      if (text) blocks.push({ kind: "text", runs: [{ text, style: "regular" }] });
    }
  }
  return { blocks, pictures, placed, tables, used: useHtml ? "formatted" : email.plain !== undefined ? "plain" : "none" };
}

/** A typed email as .eml text, so it follows the same path as a saved one. Line breaks cannot add header lines. */
export function composeEml(fields: { from: string; to: string; cc: string; date: string; subject: string; body: string }): string {
  const one = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
  const lines = [["From", fields.from], ["To", fields.to], ["Cc", fields.cc], ["Date", fields.date], ["Subject", fields.subject]].filter(([, v]) => one(v) !== "").map(([k, v]) => `${k}: ${one(v)}`);
  return [...lines, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: 8bit", "", fields.body.replace(/\r\n?/g, "\n").replace(/\n/g, "\r\n")].join("\r\n");
}

export async function run(input: FileInput[], options: Options, ctx: EngineContext, loadFont?: FontLoader): Promise<EngineResult> {
  try {
    if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one saved email (.eml) or type one in." } };
    const [file] = input;
    ctx.onProgress(20, `Reading ${file.name}`);
    const email = readEmail(file.bytes, file.name);
    const { blocks, pictures, placed, tables, used } = emailBlocks(email, options);
    ctx.onProgress(50, "Writing the pages");
    const pdf = await writeTextPdf(blocks, options, { title: email.subject || baseName(file.name), loadFont });
    if ("ok" in pdf) return pdf;
    const notes = [plural(pdf.pages, "page"), used === "none" ? "this email has no message text" : `${used} message text`];
    if (email.attachments.length) notes.push(`${plural(email.attachments.length, "attachment")} named but not included`);
    if (tables) notes.push(`${plural(tables, "table")} drawn as ${tables === 1 ? "a grid" : "grids"}`);
    if (placed) notes.push(`${plural(placed, "picture")} placed`);
    if (pictures) notes.push(`${plural(pictures, "picture")} left out (pictures on the web are never fetched; only PNG and JPG pictures inside the email are placed)`);
    if (pdf.replaced) notes.push(replacedNote(pdf.replaced));
    ctx.onProgress(100, "Done");
    return { ok: true, data: pdf.data, files: [{ name: `${baseName(file.name)}.pdf`, data: pdf.data, mime: "application/pdf" }], stats: { bytesIn: file.bytes.byteLength, bytesOut: pdf.data.byteLength, itemsIn: 1, itemsOut: pdf.pages, note: notes.join(", ") } };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    if (e instanceof InvalidEmail) return { ok: false, error: { code: "invalid_input", message: e.message } };
    ctx.logger.error("email-to-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "This email could not be turned into a PDF." } };
  }
}

// Reads and removes the hidden information in JPG, PNG and WebP files (camera details, dates, location,
// editing history, comments) from the file's own bytes. Pure, so it runs in Node tests.
// Removing never touches the pixels: the picture data is copied byte for byte, so no quality is lost.
import { sniffPicture, type PictureType } from "./pictureSniff";

export type MetaGroup = "Location" | "Date" | "Camera" | "Author" | "Picture" | "Other";
export interface MetaItem { group: MetaGroup; label: string; value: string }
export interface MetaBlock { name: string; bytes: number }
export interface PictureMetadata {
  type: PictureType;
  items: MetaItem[];
  /** Every block of hidden information found, with its size, whether or not its content could be read. */
  blocks: MetaBlock[];
  location: { latitude: number; longitude: number } | null;
  /** Stored turn marker 1 to 8, when the file holds one. */
  orientation: number | null;
}

const ascii = (b: Uint8Array, start: number, end: number) => { let s = ""; for (let i = start; i < end && i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
const utf8 = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);
const startsWith = (b: Uint8Array, at: number, text: string) => at + text.length <= b.length && ascii(b, at, at + text.length) === text;
const clean = (s: string) => s.replace(/\0+$/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim();
const cut = (s: string, max = 300) => (s.length > max ? `${s.slice(0, max)} (first ${max} of ${s.length} characters)` : s);

// ---------- EXIF (a small TIFF file inside the picture) ----------

interface TiffReader { u16(at: number): number; u32(at: number): number; i32(at: number): number; bytes: Uint8Array }
const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
type Entry = { tag: number; type: number; count: number; at: number };

function tiffReader(b: Uint8Array): TiffReader | null {
  if (b.length < 8) return null;
  const little = b[0] === 0x49 && b[1] === 0x49, big = b[0] === 0x4d && b[1] === 0x4d;
  if (!little && !big) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const r: TiffReader = { bytes: b, u16: (at) => view.getUint16(at, little), u32: (at) => view.getUint32(at, little), i32: (at) => view.getInt32(at, little) };
  return r.u16(2) === 42 ? r : null;
}

function readIfd(r: TiffReader, offset: number): { entries: Entry[]; next: number } {
  const b = r.bytes, entries: Entry[] = [];
  if (offset < 8 || offset + 2 > b.length) return { entries, next: 0 };
  const n = r.u16(offset);
  for (let i = 0; i < n && i < 500; i++) {
    const p = offset + 2 + i * 12;
    if (p + 12 > b.length) break;
    const type = r.u16(p + 2), count = r.u32(p + 4), size = (TYPE_SIZE[type] ?? 0) * count;
    if (!size) continue;
    const at = size <= 4 ? p + 8 : r.u32(p + 8);
    if (at + size > b.length) continue;
    entries.push({ tag: r.u16(p), type, count, at });
  }
  const end = offset + 2 + n * 12;
  return { entries, next: end + 4 <= b.length ? r.u32(end) : 0 };
}

function numbers(r: TiffReader, e: Entry): number[] {
  const out: number[] = [];
  for (let i = 0; i < e.count && i < 16; i++) {
    const p = e.at + i * TYPE_SIZE[e.type];
    if (e.type === 3) out.push(r.u16(p));
    else if (e.type === 4) out.push(r.u32(p));
    else if (e.type === 9) out.push(r.i32(p));
    else if (e.type === 5) { const d = r.u32(p + 4); out.push(d ? r.u32(p) / d : NaN); }
    else if (e.type === 10) { const d = r.i32(p + 4); out.push(d ? r.i32(p) / d : NaN); }
    else out.push(r.bytes[p]);
  }
  return out;
}
const text = (r: TiffReader, e: Entry) => clean(e.type === 2 ? utf8(r.bytes.subarray(e.at, e.at + e.count)) : "");
const trim = (n: number, places = 2) => String(Number(n.toFixed(places)));

const TURNS: Record<number, string> = {
  1: "1: upright", 2: "2: mirrored", 3: "3: upside down", 4: "4: mirrored and upside down",
  5: "5: mirrored and turned", 6: "6: turned a quarter clockwise to view", 7: "7: mirrored and turned", 8: "8: turned a quarter anticlockwise to view",
};

interface ExifFacts { items: MetaItem[]; location: PictureMetadata["location"]; orientation: number | null }

/** Reads the fields people care about from an EXIF block. Anything malformed is skipped, never guessed. */
export function readExif(b: Uint8Array): ExifFacts {
  const facts: ExifFacts = { items: [], location: null, orientation: null };
  const r = tiffReader(b);
  if (!r) return facts;
  const add = (group: MetaGroup, label: string, value: string) => { if (value !== "") facts.items.push({ group, label, value: cut(value) }); };
  const ifd0 = readIfd(r, r.u32(4));
  let exifAt = 0, gpsAt = 0;
  const TEXT0: Record<number, [MetaGroup, string]> = {
    0x010f: ["Camera", "Camera maker"], 0x0110: ["Camera", "Camera model"], 0x0131: ["Camera", "Software"], 0x0132: ["Date", "File changed"],
    0x013b: ["Author", "Artist"], 0x8298: ["Author", "Copyright"], 0x010e: ["Other", "Description"], 0xc614: ["Camera", "Camera model (unique)"],
  };
  for (const e of ifd0.entries) {
    if (TEXT0[e.tag]) add(TEXT0[e.tag][0], TEXT0[e.tag][1], text(r, e));
    else if (e.tag === 0x0112) { const v = numbers(r, e)[0]; if (v >= 1 && v <= 8) { facts.orientation = v; add("Picture", "Stored turn marker", TURNS[v]); } }
    else if (e.tag === 0x8769) exifAt = numbers(r, e)[0];
    else if (e.tag === 0x8825) gpsAt = numbers(r, e)[0];
  }
  if (exifAt) {
    const TEXT1: Record<number, [MetaGroup, string]> = {
      0x9003: ["Date", "Taken"], 0x9004: ["Date", "Digitised"], 0x9010: ["Date", "Time zone of file change"], 0x9011: ["Date", "Time zone when taken"],
      0xa434: ["Camera", "Lens"], 0xa433: ["Camera", "Lens maker"], 0xa431: ["Camera", "Camera serial number"], 0xa435: ["Camera", "Lens serial number"],
      0xa430: ["Author", "Camera owner"], 0xa420: ["Other", "Unique picture ID"],
    };
    for (const e of readIfd(r, exifAt).entries) {
      const v = numbers(r, e)[0];
      if (TEXT1[e.tag]) add(TEXT1[e.tag][0], TEXT1[e.tag][1], text(r, e));
      else if (e.tag === 0x829a && v > 0) add("Camera", "Exposure time", v >= 1 ? `${trim(v)} s` : `1/${Math.round(1 / v)} s`);
      else if (e.tag === 0x829d && v > 0) add("Camera", "Aperture", `f/${trim(v, 1)}`);
      else if (e.tag === 0x8827 && v > 0) add("Camera", "ISO", String(v));
      else if (e.tag === 0x920a && v > 0) add("Camera", "Focal length", `${trim(v, 1)} mm`);
      else if (e.tag === 0xa405 && v > 0) add("Camera", "Focal length (35 mm equivalent)", `${v} mm`);
      else if (e.tag === 0x9209 && e.type === 3) add("Camera", "Flash", v & 1 ? "Fired" : "Did not fire");
      else if (e.tag === 0x927c) add("Other", "Maker notes", `${e.count.toLocaleString("en-US")} bytes of camera maker data`);
      else if (e.tag === 0x9286 && e.count > 8) add("Other", "User comment", clean(ascii(r.bytes, e.at + 8, e.at + e.count)));
    }
  }
  if (gpsAt) {
    const g: Record<number, Entry> = {};
    for (const e of readIfd(r, gpsAt).entries) g[e.tag] = e;
    const degrees = (e: Entry | undefined, ref: Entry | undefined, negative: string): number | null => {
      if (!e || e.count < 3) return null;
      const [d, m, s] = numbers(r, e);
      if (![d, m, s].every(Number.isFinite)) return null;
      const value = d + m / 60 + s / 3600;
      return ref && text(r, ref).toUpperCase().startsWith(negative) ? -value : value;
    };
    const lat = degrees(g[2], g[1], "S"), lon = degrees(g[4], g[3], "W");
    if (lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0 && !g[1])) {
      facts.location = { latitude: lat, longitude: lon };
      add("Location", "Where it was taken", `${lat.toFixed(6)}, ${lon.toFixed(6)} (latitude, longitude)`);
    }
    if (g[6]) { const alt = numbers(r, g[6])[0]; if (Number.isFinite(alt)) add("Location", "Altitude", `${trim(g[5] && numbers(r, g[5])[0] === 1 ? -alt : alt, 1)} m`); }
    if (g[0x1d]) add("Location", "Location date", text(r, g[0x1d]));
    if (g[7] && g[7].count >= 3) { const [h, m, s] = numbers(r, g[7]); if ([h, m, s].every(Number.isFinite)) add("Location", "Location time (UTC)", [h, m, Math.floor(s)].map((n) => String(n).padStart(2, "0")).join(":")); }
  }
  if (ifd0.next) {
    const thumb = readIfd(r, ifd0.next).entries.find((e) => e.tag === 0x0202);
    if (thumb) add("Other", "Small copy of the picture inside the file", `${numbers(r, thumb)[0].toLocaleString("en-US")} bytes. It can show the picture as it was before editing`);
  }
  return facts;
}

/** The smallest EXIF block that keeps a photo the right way up, holding nothing else. */
export function orientationExif(orientation: number): Uint8Array {
  return new Uint8Array([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0]);
}

// ---------- walking each file type ----------

interface Part { kind: "keep" | "drop" | "exif"; name: string; start: number; end: number; exif?: Uint8Array }

function jpegParts(b: Uint8Array): Part[] | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const parts: Part[] = [{ kind: "keep", name: "start", start: 0, end: 2 }];
  let p = 2;
  while (p + 2 <= b.length) {
    if (b[p] !== 0xff) return null;
    const marker = b[p + 1];
    if (marker === 0xff) { p++; continue; }
    if (marker === 0xd9) { parts.push({ kind: "keep", name: "end", start: p, end: p + 2 }); p += 2; break; }
    if (p + 4 > b.length) return null;
    const length = (b[p + 2] << 8) | b[p + 3], end = p + 2 + length;
    if (length < 2 || end > b.length) return null;
    const body = p + 4;
    let part: Part = { kind: "keep", name: "picture data", start: p, end };
    if (marker === 0xe1 && startsWith(b, body, "Exif\0\0")) part = { kind: "exif", name: "EXIF (camera details, dates, location)", start: p, end, exif: b.subarray(body + 6, end) };
    else if (marker === 0xe1 && startsWith(b, body, "http://ns.adobe.com/xap/1.0/\0")) part = { kind: "drop", name: "XMP (editing history and descriptions)", start: p, end };
    else if (marker === 0xe1 && startsWith(b, body, "http://ns.adobe.com/xmp/extension/\0")) part = { kind: "drop", name: "XMP (extended)", start: p, end };
    else if (marker === 0xe2 && startsWith(b, body, "ICC_PROFILE\0")) part = { kind: "keep", name: "colour profile", start: p, end };
    else if (marker === 0xed) part = { kind: "drop", name: "IPTC (captions, keywords, author)", start: p, end };
    else if (marker === 0xfe) part = { kind: "drop", name: "Comment", start: p, end };
    else if (marker === 0xe0 || marker === 0xee) part = { kind: "keep", name: "picture data", start: p, end };
    else if (marker >= 0xe1 && marker <= 0xef) part = { kind: "drop", name: marker === 0xe2 ? "Extra pictures or maker data (APP2)" : `Maker data (APP${marker - 0xe0})`, start: p, end };
    parts.push(part);
    p = end;
    if (marker === 0xda) {
      // Compressed picture data runs until the next real marker (not a stuffed 00 and not a restart marker).
      let q = p;
      while (q + 1 < b.length && !(b[q] === 0xff && b[q + 1] !== 0 && !(b[q + 1] >= 0xd0 && b[q + 1] <= 0xd7) && b[q + 1] !== 0xff)) q++;
      if (q + 1 >= b.length) q = b.length;
      parts.push({ kind: "keep", name: "picture data", start: p, end: q });
      p = q;
    }
  }
  if (p < b.length) parts.push({ kind: "drop", name: "Data after the end of the picture", start: p, end: b.length });
  return parts;
}

const PNG_TEXT = new Set(["tEXt", "zTXt", "iTXt"]);
function pngParts(b: Uint8Array): Part[] | null {
  if (b.length < 20 || !startsWith(b, 1, "PNG")) return null;
  const parts: Part[] = [{ kind: "keep", name: "start", start: 0, end: 8 }];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 8;
  while (p + 12 <= b.length) {
    const length = view.getUint32(p), type = ascii(b, p + 4, p + 8), end = p + 12 + length;
    if (end > b.length) return null;
    const body = p + 8;
    let part: Part = { kind: "keep", name: "picture data", start: p, end };
    if (type === "eXIf") part = { kind: "exif", name: "EXIF (camera details, dates, location)", start: p, end, exif: b.subarray(body, body + length) };
    else if (PNG_TEXT.has(type)) {
      const zero = b.indexOf(0, body), key = zero > 0 && zero < body + length ? ascii(b, body, zero) : "";
      part = { kind: "drop", name: key === "XML:com.adobe.xmp" ? "XMP (editing history and descriptions)" : `Text note${key ? `: ${key}` : ""}`, start: p, end };
    } else if (type === "tIME") part = { kind: "drop", name: "Date the file was last changed", start: p, end };
    else if (type === "iCCP") part = { kind: "keep", name: "colour profile", start: p, end };
    // Lower-case first letter: not needed to show the picture. Lower-case second letter: a private addition by some program.
    else if (/^[a-z][a-z]/.test(type)) part = { kind: "drop", name: `Private data (${type})`, start: p, end };
    parts.push(part);
    p = end;
    if (type === "IEND") break;
  }
  if (p < b.length) parts.push({ kind: "drop", name: "Data after the end of the picture", start: p, end: b.length });
  return parts;
}

function webpParts(b: Uint8Array): Part[] | null {
  if (b.length < 20 || !startsWith(b, 0, "RIFF") || !startsWith(b, 8, "WEBP")) return null;
  const parts: Part[] = [{ kind: "keep", name: "start", start: 0, end: 12 }];
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const riffEnd = Math.min(b.length, 8 + view.getUint32(4, true));
  let p = 12;
  while (p + 8 <= riffEnd) {
    const type = ascii(b, p, p + 4), size = view.getUint32(p + 4, true), end = Math.min(riffEnd, p + 8 + size + (size & 1));
    if (p + 8 + size > b.length) return null;
    let part: Part = { kind: "keep", name: type === "ICCP" ? "colour profile" : "picture data", start: p, end };
    if (type === "EXIF") { const skip = startsWith(b, p + 8, "Exif\0\0") ? 6 : 0; part = { kind: "exif", name: "EXIF (camera details, dates, location)", start: p, end, exif: b.subarray(p + 8 + skip, p + 8 + size) }; }
    else if (type === "XMP ") part = { kind: "drop", name: "XMP (editing history and descriptions)", start: p, end };
    parts.push(part);
    p = end;
  }
  if (p < b.length) parts.push({ kind: "drop", name: "Data after the end of the picture", start: p, end: b.length });
  return parts;
}

function partsOf(b: Uint8Array): { type: PictureType; parts: Part[] | null } {
  const type = sniffPicture(b).type;
  return { type, parts: type === "jpeg" ? jpegParts(b) : type === "png" ? pngParts(b) : type === "webp" ? webpParts(b) : null };
}

export const METADATA_TYPES = "JPG, PNG and WebP";

/** Everything hidden in the file that this module can find. `null` parts mean the type is not one it reads. */
export function readPictureMetadata(b: Uint8Array): PictureMetadata & { readable: boolean } {
  const { type, parts } = partsOf(b);
  const out: PictureMetadata & { readable: boolean } = { type, items: [], blocks: [], location: null, orientation: null, readable: parts !== null };
  if (!parts) return out;
  for (const part of parts) {
    if (part.kind === "keep") { if (part.name === "colour profile") out.blocks.push({ name: "Colour profile (kept when cleaning: it makes colours look right)", bytes: part.end - part.start }); continue; }
    out.blocks.push({ name: part.name, bytes: part.end - part.start });
    if (part.kind === "exif" && part.exif) {
      const facts = readExif(part.exif);
      out.items.push(...facts.items);
      out.location = out.location ?? facts.location;
      out.orientation = out.orientation ?? facts.orientation;
    } else if (part.name === "Comment") out.items.push({ group: "Other", label: "Comment", value: cut(clean(utf8(b.subarray(part.start + 4, part.end)))) });
    else if (part.name.startsWith("Text note: ")) {
      const body = part.start + 8, zero = b.indexOf(0, body);
      if (ascii(b, part.start + 4, part.start + 8) === "tEXt" && zero > 0) out.items.push({ group: "Other", label: part.name, value: cut(clean(ascii(b, zero + 1, part.end - 4))) });
    }
  }
  return out;
}

export interface StripResult { bytes: Uint8Array; removed: MetaBlock[]; keptTurn: boolean; hadLocation: boolean }

/** A copy of the file without its hidden information. Pixels, colour profile and the right-way-up marker stay. */
export function stripPictureMetadata(b: Uint8Array): StripResult | null {
  const { type, parts } = partsOf(b);
  if (!parts) return null;
  const removed: MetaBlock[] = [], chunks: Uint8Array[] = [];
  let orientation: number | null = null, hadLocation = false, exifOnly = false;
  for (const part of parts) {
    if (part.kind === "exif" && part.exif) {
      const facts = readExif(part.exif);
      orientation = orientation ?? facts.orientation; hadLocation = hadLocation || facts.location !== null;
      // An EXIF block that already holds only the turn marker has nothing to remove.
      if (facts.orientation && part.exif.length === 26) { exifOnly = true; continue; }
    }
    if (part.kind !== "keep") removed.push({ name: part.name, bytes: part.end - part.start });
  }
  const turn = orientation !== null && orientation >= 2 && orientation <= 8 ? orientationExif(orientation) : null;
  const u32be = (n: number) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const u32le = (n: number) => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24]);
  let turnWritten = false;
  const writeTurn = () => {
    if (!turn || turnWritten) return;
    turnWritten = true;
    if (type === "jpeg") { const len = turn.length + 8; chunks.push(new Uint8Array([0xff, 0xe1, len >> 8, len & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]), turn); }
    else if (type === "png") { const body = new Uint8Array([0x65, 0x58, 0x49, 0x66, ...turn]); chunks.push(u32be(turn.length), body, u32be(crc32(body))); }
    else chunks.push(new Uint8Array([0x45, 0x58, 0x49, 0x46]), u32le(turn.length), turn);
  };
  parts.forEach((part, i) => {
    if (part.kind !== "keep") return;
    let piece = b.subarray(part.start, part.end);
    const fourcc = ascii(b, part.start, part.start + 4);
    // WebP: the header chunk lists which extras the file holds, so its EXIF and XMP flags must match what is left.
    if (type === "webp" && fourcc === "VP8X" && piece.length >= 9) { piece = piece.slice(); piece[8] = (piece[8] & ~0x0c) | (turn ? 0x08 : 0); }
    // PNG: the turn marker must come before the picture data. JPG: straight after the opening markers.
    if (type === "png" && ascii(b, part.start + 4, part.start + 8) === "IDAT") writeTurn();
    if (type === "jpeg" && i > 0 && !(b[part.start + 1] === 0xe0)) writeTurn();
    chunks.push(piece);
  });
  if (type === "webp") writeTurn();
  const total = chunks.reduce((n, c) => n + c.length, 0), out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  if (type === "webp") out.set(u32le(total - 8), 4);
  return { bytes: out, removed, keptTurn: turn !== null && (turnWritten || exifOnly), hadLocation };
}

let CRC: Uint32Array | null = null;
export function crc32(b: Uint8Array): number {
  if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

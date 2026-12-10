// Tells what kind of picture a file really is from its own bytes, never from
// its name. Pure, so it runs in Node tests. Only facts the header states are
// returned: a size or frame count that cannot be read is left out, not guessed.

export type PictureType = "png" | "jpeg" | "gif" | "bmp" | "webp" | "tiff" | "ico" | "heic" | "avif" | "svg" | "psd" | "jxl" | "jp2" | "unknown";

export interface PictureFacts {
  type: PictureType;
  label: string;
  mime: string;
  /** Usual file name endings, first one preferred. */
  extensions: string[];
  width?: number;
  height?: number;
  /** Stored frames, when the type can hold several and they could be counted. */
  frames?: number;
  animated?: boolean;
  /** Whether the file says it holds see-through areas. Undefined when the header does not say. */
  alpha?: boolean;
  /** JPEG only: stored turn marker 1 to 8. */
  orientation?: number;
}

const KINDS: Record<PictureType, [label: string, mime: string, extensions: string[]]> = {
  png: ["PNG", "image/png", ["png"]],
  jpeg: ["JPG", "image/jpeg", ["jpg", "jpeg", "jpe", "jfif"]],
  gif: ["GIF", "image/gif", ["gif"]],
  bmp: ["BMP", "image/bmp", ["bmp", "dib"]],
  webp: ["WebP", "image/webp", ["webp"]],
  tiff: ["TIFF", "image/tiff", ["tif", "tiff"]],
  ico: ["ICO", "image/x-icon", ["ico"]],
  heic: ["HEIC", "image/heic", ["heic", "heif"]],
  avif: ["AVIF", "image/avif", ["avif"]],
  svg: ["SVG", "image/svg+xml", ["svg"]],
  psd: ["Photoshop (PSD)", "image/vnd.adobe.photoshop", ["psd"]],
  jxl: ["JPEG XL", "image/jxl", ["jxl"]],
  jp2: ["JPEG 2000", "image/jp2", ["jp2", "j2k", "jpf", "jpx"]],
  unknown: ["Unknown", "", []],
};

const facts = (type: PictureType, more: Partial<PictureFacts> = {}): PictureFacts => {
  const [label, mime, extensions] = KINDS[type];
  return { type, label, mime, extensions, ...more };
};
export const pictureLabel = (type: PictureType) => KINDS[type][0];

const text = (b: Uint8Array, at: number, length: number) => {
  let s = "";
  for (let i = at; i < at + length && i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
};
const starts = (b: Uint8Array, bytes: number[], at = 0) => bytes.every((v, i) => b[at + i] === v);
const u16le = (b: Uint8Array, at: number) => b[at] | (b[at + 1] << 8);
const u32le = (b: Uint8Array, at: number) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
const u32be = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const u16be = (b: Uint8Array, at: number) => (b[at] << 8) | b[at + 1];

function png(b: Uint8Array): PictureFacts {
  if (b.length < 33 || text(b, 12, 4) !== "IHDR") return facts("png");
  const colourType = b[25];
  let alpha = colourType === 4 || colourType === 6, animated = false, frames: number | undefined;
  // Walk the chunks before the pixel data: tRNS marks see-through palette colours, acTL marks an animation.
  for (let at = 8; at + 12 <= b.length;) {
    const length = u32be(b, at), name = text(b, at + 4, 4);
    if (name === "IDAT" || name === "IEND") break;
    if (name === "tRNS") alpha = true;
    if (name === "acTL" && at + 12 <= b.length) { animated = true; frames = u32be(b, at + 8); }
    at += 12 + length;
  }
  return facts("png", { width: u32be(b, 16), height: u32be(b, 20), alpha, animated, ...(frames ? { frames } : {}) });
}

function jpeg(b: Uint8Array): PictureFacts {
  // Walk the segments to the frame header (SOF), picking up the EXIF turn marker on the way.
  let orientation: number | undefined;
  for (let at = 2; at + 4 <= b.length;) {
    if (b[at] !== 0xff) break;
    const marker = b[at + 1];
    if (marker === 0xff) { at++; continue; }
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { at += 2; continue; }
    const length = u16be(b, at + 2);
    if (length < 2) break;
    if (marker === 0xe1 && text(b, at + 4, 6) === "Exif\0\0") orientation = exifOrientation(b, at + 10, at + 2 + length) ?? orientation;
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof && at + 9 <= b.length) return facts("jpeg", { height: u16be(b, at + 5), width: u16be(b, at + 7), alpha: false, ...(orientation ? { orientation } : {}) });
    if (marker === 0xda) break;
    at += 2 + length;
  }
  return facts("jpeg", { alpha: false, ...(orientation ? { orientation } : {}) });
}

function exifOrientation(b: Uint8Array, tiff: number, end: number): number | undefined {
  if (tiff + 8 > end || end > b.length) return undefined;
  const order = text(b, tiff, 2);
  if (order !== "II" && order !== "MM") return undefined;
  const r16 = order === "II" ? u16le : u16be, r32 = order === "II" ? u32le : u32be;
  const ifd = tiff + r32(b, tiff + 4);
  if (ifd + 2 > end) return undefined;
  const count = r16(b, ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) return undefined;
    if (r16(b, entry) === 0x0112) { const v = r16(b, entry + 8); return v >= 1 && v <= 8 ? v : undefined; }
  }
  return undefined;
}

function gif(b: Uint8Array): PictureFacts {
  if (b.length < 13) return facts("gif");
  const width = u16le(b, 6), height = u16le(b, 8);
  let at = 13 + (b[10] & 0x80 ? 3 * (1 << ((b[10] & 7) + 1)) : 0);
  const skipBlocks = () => { while (at < b.length && b[at] !== 0) at += b[at] + 1; at++; };
  let frames = 0, alpha = false;
  while (at < b.length) {
    const kind = b[at];
    if (kind === 0x3b) break;
    if (kind === 0x21) {
      // Graphic control extension: bit 0 of its flags says one palette colour is see-through.
      if (b[at + 1] === 0xf9 && b[at + 2] === 4 && (b[at + 3] & 1)) alpha = true;
      at += 2; skipBlocks();
    } else if (kind === 0x2c) {
      if (at + 10 > b.length) break;
      frames++;
      at += 10 + (b[at + 9] & 0x80 ? 3 * (1 << ((b[at + 9] & 7) + 1)) : 0);
      at++; skipBlocks();
    } else break;
  }
  // A cut-off file still reports the frames that could be counted; an unreadable one reports none.
  return facts("gif", { width, height, alpha, ...(frames > 0 ? { frames, animated: frames > 1 } : {}) });
}

function bmp(b: Uint8Array): PictureFacts | null {
  if (b.length < 26) return null;
  const header = u32le(b, 14);
  if (![12, 40, 52, 56, 64, 108, 124].includes(header)) return null;
  if (header === 12) return facts("bmp", { width: u16le(b, 18), height: u16le(b, 20), alpha: false });
  const signed = (v: number) => (v > 0x7fffffff ? v - 0x100000000 : v);
  return facts("bmp", { width: Math.abs(signed(u32le(b, 18))), height: Math.abs(signed(u32le(b, 22))) });
}

function webp(b: Uint8Array): PictureFacts {
  const chunk = text(b, 12, 4);
  if (chunk === "VP8X" && b.length >= 30) {
    const flags = b[20];
    return facts("webp", { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), alpha: (flags & 0x10) !== 0, animated: (flags & 0x02) !== 0 });
  }
  if (chunk === "VP8L" && b.length >= 25 && b[20] === 0x2f) {
    const bits = u32le(b, 21);
    return facts("webp", { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff), alpha: ((bits >>> 28) & 1) === 1, animated: false });
  }
  if (chunk === "VP8 " && b.length >= 30 && starts(b, [0x9d, 0x01, 0x2a], 23)) {
    return facts("webp", { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff, alpha: false, animated: false });
  }
  return facts("webp");
}

function tiff(b: Uint8Array): PictureFacts {
  const little = b[0] === 0x49;
  const r16 = little ? u16le : u16be, r32 = little ? u32le : u32be;
  const ifd = r32(b, 4);
  if (ifd + 2 > b.length) return facts("tiff");
  let width: number | undefined, height: number | undefined;
  const count = r16(b, ifd);
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > b.length) break;
    const tag = r16(b, entry), type = r16(b, entry + 2);
    const value = type === 3 ? r16(b, entry + 8) : type === 4 ? r32(b, entry + 8) : undefined;
    if (tag === 256) width = value;
    if (tag === 257) height = value;
  }
  return facts("tiff", { ...(width ? { width } : {}), ...(height ? { height } : {}) });
}

function isoMedia(b: Uint8Array): PictureFacts | null {
  if (text(b, 4, 4) !== "ftyp") return null;
  const size = Math.min(u32be(b, 0), b.length);
  const brands = [text(b, 8, 4)];
  for (let at = 16; at + 4 <= size; at += 4) brands.push(text(b, at, 4));
  if (brands.some((x) => x === "avif" || x === "avis")) return facts("avif", brands.includes("avis") ? { animated: true } : {});
  if (brands.some((x) => ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"].includes(x))) return facts("heic");
  if (brands[0] === "jp2 " || brands[0] === "jpx ") return facts("jp2");
  return null;
}

function svg(b: Uint8Array): boolean {
  let head: string;
  try { head = new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(0, Math.min(b.length, 4096)), { stream: true }); }
  catch { return false; }
  // Skip what may legally come before the root tag: a byte order mark, the XML line, comments and a DOCTYPE.
  let rest = head.replace(/^\uFEFF/, "").trimStart();
  for (;;) {
    const before = rest;
    if (rest.startsWith("<?")) { const end = rest.indexOf("?>"); if (end < 0) return false; rest = rest.slice(end + 2).trimStart(); }
    else if (rest.startsWith("<!--")) { const end = rest.indexOf("-->"); if (end < 0) return false; rest = rest.slice(end + 3).trimStart(); }
    else if (/^<!doctype/i.test(rest)) { const end = rest.indexOf(">"); if (end < 0) return false; rest = rest.slice(end + 1).trimStart(); }
    if (rest === before) break;
  }
  return /^<svg[\s>/]/.test(rest) || /^<[A-Za-z][\w.-]*:svg[\s>/]/.test(rest);
}

/** Reads the real type of a picture file from its first bytes. */
export function sniffPicture(b: Uint8Array): PictureFacts {
  if (starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return png(b);
  if (starts(b, [0xff, 0xd8, 0xff])) return jpeg(b);
  const six = text(b, 0, 6);
  if (six === "GIF87a" || six === "GIF89a") return gif(b);
  if (text(b, 0, 4) === "RIFF" && text(b, 8, 4) === "WEBP") return webp(b);
  if (starts(b, [0x49, 0x49, 0x2a, 0x00]) || starts(b, [0x4d, 0x4d, 0x00, 0x2a])) return tiff(b);
  if (text(b, 0, 4) === "8BPS") return facts("psd", b.length >= 22 ? { height: u32be(b, 14), width: u32be(b, 18) } : {});
  if (starts(b, [0xff, 0x0a]) || starts(b, [0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a])) return facts("jxl");
  if (starts(b, [0, 0, 0, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a])) return facts("jp2");
  const iso = isoMedia(b);
  if (iso) return iso;
  if (text(b, 0, 2) === "BM") { const found = bmp(b); if (found) return found; }
  if (starts(b, [0, 0, 1, 0]) && b.length >= 22 && u16le(b, 4) > 0 && b[9] === 0) {
    return facts("ico", { width: b[6] || 256, height: b[7] || 256, frames: u16le(b, 4) });
  }
  if (svg(b)) return facts("svg");
  return facts("unknown");
}

/** The ending of a file name in lower case, or "" when it has none. */
export const nameEnding = (name: string) => { const m = /\.([^./\\]+)$/.exec(name); return m ? m[1].toLowerCase() : ""; };
export const endingFits = (name: string, found: PictureFacts) => found.extensions.includes(nameEnding(name));

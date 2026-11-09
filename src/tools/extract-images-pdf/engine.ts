// Extract Images from PDF: saves the pictures stored inside a PDF, as they are stored.
// JPEG pictures are copied byte for byte (no quality loss); other pictures are saved as PNG.
// Pure and Node-testable: pdf-lib + fflate only, no canvas.
import type { PDFDict, PDFDocument, PDFObject } from "pdf-lib";
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { parseRanges } from "../split-pdf/engine";
import { plural } from "../shared/pdfRead";
import { encodePng, unpredictPng, type PngColorType } from "./png";

export interface ExtractImagesOptions {
  pages: "all" | "some";
  range?: string;
  /** Skip pictures narrower or shorter than this many pixels (bullets, lines, tiny icons). 0 keeps all. */
  minPx: number;
}

type PdfLib = typeof import("pdf-lib");

export interface ImageOut { ext: "jpg" | "jp2" | "png"; mime: string; data: Uint8Array }
export type ImageResult = ImageOut | { skip: string };

const MAX_IMAGES = 2000;
const MAX_PIXELS = 80_000_000;

type BaseCs = "gray" | "rgb" | "cmyk";
type Cs =
  | { kind: BaseCs }
  | { kind: "indexed"; base: BaseCs; hival: number; lookup: Uint8Array }
  | { kind: "unsupported"; why: string };

const COMPS: Record<BaseCs, number> = { gray: 1, rgb: 3, cmyk: 4 };

/** Reasons shown to the visitor, keyed by what the tool can't save yet. */
const WHY = {
  fax: "black-and-white scan formats (fax or JBIG2)",
  filter: "older packing formats",
  colour: "special ink colours",
  depth: "unusual colour depths",
  damaged: "damaged picture data",
  big: "pictures over 80 megapixels",
};

/** Converts CMYK (0-255 each) to RGB with the simple formula; good enough for previews and reuse. */
export function cmykToRgb(c: number, m: number, y: number, k: number): [number, number, number] {
  const ik = 255 - k;
  return [Math.round(((255 - c) * ik) / 255), Math.round(((255 - m) * ik) / 255), Math.round(((255 - y) * ik) / 255)];
}

/** Reads packed samples into 8-bit values, one per channel. Indexed values stay as palette numbers. */
function toBytes(src: Uint8Array, w: number, h: number, comps: number, bpc: number, scale: boolean): Uint8Array {
  const out = new Uint8Array(w * h * comps);
  const rb = Math.ceil((w * comps * bpc) / 8);
  const max = (1 << bpc) - 1;
  let o = 0;
  for (let y = 0; y < h; y++) {
    const row = y * rb;
    for (let i = 0; i < w * comps; i++) {
      let v: number;
      if (bpc === 8) v = src[row + i];
      else if (bpc === 16) v = src[row + i * 2];
      else {
        const bit = i * bpc;
        v = (src[row + (bit >> 3)] >> (8 - bpc - (bit & 7))) & max;
        if (scale) v = Math.round((v * 255) / max);
      }
      out[o++] = v;
    }
  }
  return out;
}

function paletteRgb(cs: Extract<Cs, { kind: "indexed" }>): Uint8Array {
  const n = Math.min(256, cs.hival + 1);
  const bc = COMPS[cs.base];
  const pal = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    const at = i * bc;
    const g = (j: number) => cs.lookup[at + j] ?? 0;
    const rgb = cs.base === "rgb" ? [g(0), g(1), g(2)] : cs.base === "gray" ? [g(0), g(0), g(0)] : cmykToRgb(g(0), g(1), g(2), g(3));
    pal.set(rgb, i * 3);
  }
  return pal;
}

/**
 * Turns decoded picture samples into a PNG. Pure: exported for tests.
 * `alpha` is an 8-bit see-through mask of the same size, or null.
 */
export function samplesToPng(w: number, h: number, bpc: number, cs: Cs, samples: Uint8Array, alpha: Uint8Array | null): ImageResult {
  if (cs.kind === "unsupported") return { skip: cs.why };
  const comps = cs.kind === "indexed" ? 1 : COMPS[cs.kind];
  if (![1, 2, 4, 8, 16].includes(bpc) || (cs.kind === "indexed" && bpc === 16)) return { skip: WHY.depth };
  const need = Math.ceil((w * comps * bpc) / 8) * h;
  if (samples.length < need) return { skip: WHY.damaged };
  const png = (d: number, t: PngColorType, s: Uint8Array, pal?: Uint8Array): ImageResult => ({ ext: "png", mime: "image/png", data: encodePng(w, h, d, t, s, pal) });

  if (!alpha) {
    if (cs.kind === "gray") return png(bpc, 0, samples);
    if (cs.kind === "rgb") return bpc === 8 || bpc === 16 ? png(bpc, 2, samples) : png(8, 2, toBytes(samples, w, h, 3, bpc, true));
    if (cs.kind === "indexed") return png(bpc, 3, samples, paletteRgb(cs));
    const px = toBytes(samples, w, h, 4, bpc, true);
    const rgb = new Uint8Array(w * h * 3);
    for (let i = 0, o = 0; i < px.length; i += 4, o += 3) rgb.set(cmykToRgb(px[i], px[i + 1], px[i + 2], px[i + 3]), o);
    return png(8, 2, rgb);
  }

  // With a see-through mask: expand to 8-bit gray+alpha or RGBA.
  const px = toBytes(samples, w, h, comps, bpc, cs.kind !== "indexed");
  const n = w * h;
  if (cs.kind === "gray") {
    const ga = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) { ga[i * 2] = px[i]; ga[i * 2 + 1] = alpha[i]; }
    return png(8, 4, ga);
  }
  const rgba = new Uint8Array(n * 4);
  const pal = cs.kind === "indexed" ? paletteRgb(cs) : null;
  for (let i = 0; i < n; i++) {
    let rgb: ArrayLike<number>;
    if (pal) { const k = Math.min(px[i], pal.length / 3 - 1) * 3; rgb = [pal[k], pal[k + 1], pal[k + 2]]; }
    else if (cs.kind === "rgb") rgb = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    else rgb = cmykToRgb(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]);
    rgba[i * 4] = rgb[0]; rgba[i * 4 + 1] = rgb[1]; rgba[i * 4 + 2] = rgb[2]; rgba[i * 4 + 3] = alpha[i];
  }
  return png(8, 6, rgba);
}

// ---------- PDF reading ----------

function makeReader(lib: PdfLib, doc: PDFDocument) {
  const { PDFName, PDFArray, PDFDict, PDFNumber, PDFRawStream, PDFString, PDFHexString, PDFBool } = lib;
  const N = (s: string) => PDFName.of(s);
  const look = (o: PDFObject | undefined) => (o ? doc.context.lookup(o) : undefined);
  const num = (o: PDFObject | undefined, d: number) => { const v = look(o); return v instanceof PDFNumber ? v.asNumber() : d; };
  const name = (o: PDFObject | undefined) => { const v = look(o); return v instanceof PDFName ? v.decodeText() : ""; };

  /** Runs the stream's packing filters. Returns bytes plus the final picture format, or a skip reason. */
  function decode(stream: InstanceType<PdfLib["PDFRawStream"]>, unzlib: (b: Uint8Array) => Uint8Array):
    { bytes: Uint8Array; kind: "raw" | "jpg" | "jp2" } | { skip: string } {
    const f = look(stream.dict.get(N("Filter")));
    const p = look(stream.dict.get(N("DecodeParms")) ?? stream.dict.get(N("DP")));
    const filters = f instanceof PDFArray ? f.asArray().map((x) => name(x)) : f ? [name(f)] : [];
    const parms = (i: number) => {
      const v = p instanceof PDFArray ? look(p.get(i)) : i === 0 ? p : undefined;
      return v instanceof PDFDict ? v : undefined;
    };
    let bytes = stream.contents;
    for (let i = 0; i < filters.length; i++) {
      const fl = filters[i];
      if (fl === "DCTDecode" || fl === "DCT") return i === filters.length - 1 ? { bytes, kind: "jpg" } : { skip: WHY.filter };
      if (fl === "JPXDecode") return i === filters.length - 1 ? { bytes, kind: "jp2" } : { skip: WHY.filter };
      if (fl === "CCITTFaxDecode" || fl === "CCF" || fl === "JBIG2Decode") return { skip: WHY.fax };
      if (fl !== "FlateDecode" && fl !== "Fl") return { skip: WHY.filter };
      try { bytes = unzlib(bytes); } catch { return { skip: WHY.damaged }; }
      const dp = parms(i);
      const pred = dp ? num(dp.get(N("Predictor")), 1) : 1;
      if (pred >= 10) {
        const colors = num(dp!.get(N("Colors")), 1), bpc = num(dp!.get(N("BitsPerComponent")), 8), cols = num(dp!.get(N("Columns")), 1);
        const un = unpredictPng(bytes, Math.ceil((colors * bpc * cols) / 8), Math.max(1, Math.ceil((colors * bpc) / 8)));
        if (!un) return { skip: WHY.damaged };
        bytes = un;
      } else if (pred === 2) return { skip: WHY.filter };
    }
    return { bytes, kind: "raw" };
  }

  function colourSpace(o: PDFObject | undefined, unzlib: (b: Uint8Array) => Uint8Array, depth = 0): Cs {
    const v = look(o);
    if (depth > 3) return { kind: "unsupported", why: WHY.colour };
    if (v instanceof PDFName) {
      const n = v.decodeText();
      if (n === "DeviceGray" || n === "G" || n === "CalGray") return { kind: "gray" };
      if (n === "DeviceRGB" || n === "RGB" || n === "CalRGB") return { kind: "rgb" };
      if (n === "DeviceCMYK" || n === "CMYK") return { kind: "cmyk" };
      return { kind: "unsupported", why: WHY.colour };
    }
    if (v instanceof PDFArray) {
      const head = name(v.get(0));
      if (head === "CalGray") return { kind: "gray" };
      if (head === "CalRGB") return { kind: "rgb" };
      if (head === "ICCBased") {
        const s = look(v.get(1));
        if (s instanceof PDFRawStream) {
          const n = num(s.dict.get(N("N")), 0);
          if (n === 1) return { kind: "gray" };
          if (n === 3) return { kind: "rgb" };
          if (n === 4) return { kind: "cmyk" };
          const alt = s.dict.get(N("Alternate"));
          if (alt) return colourSpace(alt, unzlib, depth + 1);
        }
        return { kind: "unsupported", why: WHY.colour };
      }
      if (head === "Indexed" || head === "I") {
        const base = colourSpace(v.get(1), unzlib, depth + 1);
        if (base.kind !== "gray" && base.kind !== "rgb" && base.kind !== "cmyk") return { kind: "unsupported", why: WHY.colour };
        const hival = num(v.get(2), 255);
        const lk = look(v.get(3));
        let lookup: Uint8Array | null = null;
        if (lk instanceof PDFHexString || lk instanceof PDFString) lookup = lk.asBytes();
        else if (lk instanceof PDFRawStream) { const d = decode(lk, unzlib); if (!("skip" in d) && d.kind === "raw") lookup = d.bytes; }
        if (!lookup) return { kind: "unsupported", why: WHY.colour };
        return { kind: "indexed", base: base.kind, hival, lookup };
      }
    }
    return { kind: "unsupported", why: WHY.colour };
  }

  /** Saves one picture stream. */
  function image(stream: InstanceType<PdfLib["PDFRawStream"]>, unzlib: (b: Uint8Array) => Uint8Array): ImageResult {
    const d = stream.dict;
    const w = num(d.get(N("Width")) ?? d.get(N("W")), 0), h = num(d.get(N("Height")) ?? d.get(N("H")), 0);
    if (!(w > 0 && h > 0)) return { skip: WHY.damaged };
    if (w * h > MAX_PIXELS) return { skip: WHY.big };
    const dec = decode(stream, unzlib);
    if ("skip" in dec) return dec;
    if (dec.kind === "jpg") return { ext: "jpg", mime: "image/jpeg", data: dec.bytes };
    if (dec.kind === "jp2") return { ext: "jp2", mime: "image/jp2", data: dec.bytes };

    const maskFlag = look(d.get(N("ImageMask")) ?? d.get(N("IM")));
    const isMask = maskFlag instanceof PDFBool && maskFlag.asBoolean();
    const bpc = isMask ? 1 : num(d.get(N("BitsPerComponent")) ?? d.get(N("BPC")), 8);
    const cs: Cs = isMask ? { kind: "gray" } : colourSpace(d.get(N("ColorSpace")) ?? d.get(N("CS")), unzlib);
    let samples = dec.bytes;

    // Decode [1 0 ...] flips every value; for packed samples that is a bitwise NOT.
    const dArr = look(d.get(N("Decode")) ?? d.get(N("D")));
    if (dArr instanceof PDFArray && cs.kind !== "indexed" && dArr.size() >= 2) {
      const vals = dArr.asArray().map((x) => num(x, 0));
      if (vals.every((x, i) => x === (i % 2 === 0 ? 1 : 0))) samples = samples.map((b) => b ^ 0xff);
    }

    let alpha: Uint8Array | null = null;
    const sm = look(d.get(N("SMask")));
    if (sm instanceof PDFRawStream && num(sm.dict.get(N("Width")), 0) === w && num(sm.dict.get(N("Height")), 0) === h && num(sm.dict.get(N("BitsPerComponent")), 8) === 8) {
      const md = decode(sm, unzlib);
      if (!("skip" in md) && md.kind === "raw" && md.bytes.length >= w * h) alpha = md.bytes.subarray(0, w * h);
    }
    return samplesToPng(w, h, bpc, cs, samples, alpha);
  }

  /** Finds every picture used by the chosen pages (also inside reused drawings), each once, with the first page it is on. */
  function collect(pageNumbers: number[]) {
    const found: { key: string; stream: InstanceType<PdfLib["PDFRawStream"]>; page: number; w: number; h: number }[] = [];
    const seen = new Set<string>();
    const pages = doc.getPages();
    for (const pn of pageNumbers) {
      const forms = new Set<string>();
      const walk = (res: PDFDict | undefined, depth: number) => {
        if (!res || depth > 12) return;
        const xo = look(res.get(N("XObject")));
        if (!(xo instanceof PDFDict)) return;
        for (const [, ref] of xo.entries()) {
          const key = ref instanceof lib.PDFRef ? ref.toString() : "";
          const s = look(ref);
          if (!(s instanceof PDFRawStream)) continue;
          const sub = name(s.dict.get(N("Subtype")));
          if (sub === "Image") {
            if (key && seen.has(key)) continue;
            if (key) seen.add(key);
            found.push({ key, stream: s, page: pn, w: num(s.dict.get(N("Width")), 0), h: num(s.dict.get(N("Height")), 0) });
          } else if (sub === "Form") {
            if (key && forms.has(key)) continue;
            if (key) forms.add(key);
            const r = look(s.dict.get(N("Resources")));
            walk(r instanceof PDFDict ? r : undefined, depth + 1);
          }
        }
      };
      // Resources can be inherited from a parent page group.
      let node: PDFDict | undefined = pages[pn - 1].node;
      let res: PDFObject | undefined;
      for (let hop = 0; node && hop < 32 && !res; hop++) {
        res = look(node.get(N("Resources")));
        const parent = look(node.get(N("Parent")));
        node = parent instanceof PDFDict ? parent : undefined;
      }
      walk(res instanceof PDFDict ? res : undefined, 0);
    }
    return found;
  }

  return { collect, image };
}

const fail = (code: "invalid_input" | "processing_failed", message: string): EngineResult => ({ ok: false, error: { code, message } });

export async function run(input: FileInput[], options: ExtractImagesOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return fail("invalid_input", "Add one PDF file.");
  const [file] = input;
  try {
    const lib = await import("pdf-lib");
    const { unzlibSync, inflateSync } = await import("fflate");
    const unzlib = (b: Uint8Array) => { try { return unzlibSync(b); } catch { return inflateSync(b); } };
    throwIfAborted(ctx.signal);
    ctx.onProgress(5, `Reading ${file.name}`);
    let doc: PDFDocument;
    try {
      doc = await lib.PDFDocument.load(file.bytes, { ignoreEncryption: true, updateMetadata: false });
    } catch {
      return fail("invalid_input", `"${file.name}" could not be read. It may be damaged.`);
    }
    if (doc.isEncrypted) {
      // Locked pictures are scrambled, so open a decrypted copy. Files that need a real password are refused.
      const { run: unlock } = await import("../unlock-pdf/engine");
      const res = await unlock([file], { password: "" }, { ...ctx, onProgress: () => {} });
      if ("error" in res) {
        if (res.error.code === "cancelled") return res;
        return fail("invalid_input", `"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.`);
      }
      doc = await lib.PDFDocument.load(res.data, { updateMetadata: false });
    }

    const total = doc.getPageCount();
    let pageNumbers = Array.from({ length: total }, (_, i) => i + 1);
    if (options.pages === "some") {
      const g = parseRanges(options.range ?? "", total);
      if (typeof g === "string") return fail("invalid_input", g);
      pageNumbers = [...new Set(g.flat().map((i) => i + 1))].sort((a, b) => a - b);
    }

    const reader = makeReader(lib, doc);
    const all = reader.collect(pageNumbers);
    const min = Math.max(0, Math.floor(options.minPx || 0));
    const wanted = all.filter((f) => f.w >= min && f.h >= min);
    const tiny = all.length - wanted.length;
    const where = options.pages === "some" ? " on those pages" : "";
    if (all.length === 0) {
      return fail("invalid_input", `No pictures were found${where}. Text, lines and charts made inside the PDF are not pictures. To save whole pages as pictures, use PDF to JPG.`);
    }
    if (wanted.length === 0) {
      return fail("invalid_input", `All ${plural(all.length, "picture")}${where} are smaller than ${min} px. Choose "All sizes" to save them too.`);
    }
    if (wanted.length > MAX_IMAGES) wanted.length = MAX_IMAGES;

    const files: { name: string; data: Uint8Array; mime: string }[] = [];
    const skipped = new Map<string, number>();
    const perPage = new Map<number, number>();
    const pad = String(total).length;
    for (let i = 0; i < wanted.length; i++) {
      throwIfAborted(ctx.signal);
      const f = wanted[i];
      const out = reader.image(f.stream, unzlib);
      if ("skip" in out) { skipped.set(out.skip, (skipped.get(out.skip) ?? 0) + 1); continue; }
      const k = (perPage.get(f.page) ?? 0) + 1;
      perPage.set(f.page, k);
      files.push({ name: `page${String(f.page).padStart(pad, "0")}_image${k}.${out.ext}`, data: out.data, mime: out.mime });
      ctx.onProgress(10 + Math.round(((i + 1) / wanted.length) * 85), `Saving picture ${i + 1} of ${wanted.length}`);
    }

    const skippedText = [...skipped].map(([why, n]) => `${n} in ${why}`).join(", ");
    if (files.length === 0) {
      return fail("processing_failed", `The pictures in this PDF use formats this tool can't save yet (${skippedText}). PDF to JPG can still save each whole page as a picture.`);
    }
    const notes = [`${plural(files.length, "picture")} saved`];
    if (tiny) notes.push(`${tiny} tiny skipped`);
    if (skippedText) notes.push(`not saved: ${skippedText}`);
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data: files[0].data,
      files,
      stats: { bytesIn: file.bytes.byteLength, bytesOut: files.reduce((s, f) => s + f.data.byteLength, 0), itemsIn: 1, itemsOut: files.length, note: notes.join(" | ") },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return fail("cancelled" as "invalid_input", "Cancelled. Nothing was saved.");
    ctx.logger.error("extract-images-pdf failed", e);
    return fail("processing_failed", "The pictures could not be saved. Please try again.");
  }
}

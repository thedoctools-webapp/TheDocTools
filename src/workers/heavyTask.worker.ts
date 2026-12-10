/// <reference lib="webworker" />
// Generic off-main-thread worker for CPU-bound operations (hashing, parsing,
// PDF rebuilds, image resize/compress, xlsx parse/write, PDF text pages).
// Keep pure | no DOM/window access.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import * as XLSX from "xlsx";
import { sniffWorkbook } from "@/tools/shared/workbook";
import { csvToCells } from "@/tools/shared/sheetCells";
import { decodeCsv } from "@/tools/csv-to-excel/engine";
import { countGraphemes, listWords } from "@/tools/shared/textStats";

export type ImagePage = {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
};

export type WorkerRequest =
  | { id: string; op: "sha256"; payload: ArrayBuffer }
  | { id: string; op: "countBytes"; payload: ArrayBuffer }
  | { id: string; op: "textStats"; payload: string }
  | { id: string; op: "pdfPageCount"; payload: ArrayBuffer }
  | {
      id: string;
      op: "pdfRebuild";
      payload: ArrayBuffer;
      options?: {
        stripMetadata?: boolean;
        useObjectStreams?: boolean;
        producer?: string;
        title?: string;
      };
    }
  | {
      id: string;
      op: "pdfAssembleFromJpegs";
      payload: ImagePage[];
      options?: { useObjectStreams?: boolean };
    }
  | {
      id: string;
      op: "imageResize";
      payload: ArrayBuffer;
      options: {
        width: number;
        height: number;
        mime?: string;
        quality?: number;
      };
    }
  | {
      id: string;
      op: "imageCompress";
      payload: ArrayBuffer;
      options: {
        mime: string; // "image/jpeg" | "image/webp" | "image/png"
        quality?: number;
        flatten?: boolean; // paint white bg (for jpeg)
      };
    }
  | { id: string; op: "xlsxParseSheets"; payload: ArrayBuffer }
  | { id: string; op: "xlsxWriteAoa"; payload: unknown[][]; options?: { sheetName?: string } }
  | {
      id: string;
      op: "pdfBuildTextPages";
      payload: { width: number; height: number; lines: string[] }[];
      options?: { fontSize?: number; margin?: number };
    };

export type WorkerResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function textStats(text: string) {
  // Same reader as every counter tool: an emoji is one character and "3.14" is one word.
  const chars = countGraphemes(text);
  const words = listWords(text).length;
  const lines = text.split(/\r\n|\r|\n/).length;
  return { chars, words, lines };
}

async function pdfPageCount(buf: ArrayBuffer): Promise<number> {
  const doc = await PDFDocument.load(new Uint8Array(buf), { ignoreEncryption: true });
  return doc.getPageCount();
}

async function pdfRebuild(
  buf: ArrayBuffer,
  options: {
    stripMetadata?: boolean;
    useObjectStreams?: boolean;
    producer?: string;
    title?: string;
  } = {}
): Promise<Uint8Array> {
  const src = await PDFDocument.load(new Uint8Array(buf), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, src.getPageIndices());
  pages.forEach((p) => out.addPage(p));
  if (options.stripMetadata) {
    out.setTitle("");
    out.setAuthor("");
    out.setSubject("");
    out.setKeywords([]);
    out.setCreator("");
    out.setProducer("");
  } else {
    if (options.title) out.setTitle(options.title);
    if (options.producer) out.setProducer(options.producer);
  }
  return out.save({ useObjectStreams: options.useObjectStreams ?? true });
}

async function pdfAssembleFromJpegs(
  pages: ImagePage[],
  options: { useObjectStreams?: boolean } = {}
): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  for (const p of pages) {
    const img = await out.embedJpg(p.jpegBytes);
    const page = out.addPage([p.width, p.height]);
    page.drawImage(img, { x: 0, y: 0, width: p.width, height: p.height });
  }
  return out.save({ useObjectStreams: options.useObjectStreams ?? true });
}

/** A browser that cannot write the asked type writes a PNG instead; refuse that so the file matches its name. */
function savedAs(blob: Blob, mime: string): Blob {
  if (blob.type !== mime) throw new Error(`This browser cannot save ${mime.replace("image/", "").toUpperCase()} pictures. Choose another type.`);
  return blob;
}

async function imageResize(
  buf: ArrayBuffer,
  options: { width: number; height: number; mime?: string; quality?: number }
): Promise<Blob> {
  const blob = new Blob([buf]);
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(options.width, options.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, options.width, options.height);
  bitmap.close();
  return savedAs(await canvas.convertToBlob({ type: options.mime ?? "image/png", quality: options.quality }), options.mime ?? "image/png");
}

async function imageCompress(
  buf: ArrayBuffer,
  options: { mime: string; quality?: number; flatten?: boolean }
): Promise<Blob> {
  const blob = new Blob([buf]);
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d")!;
  if (options.flatten) {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return savedAs(await canvas.convertToBlob({ type: options.mime, quality: options.quality }), options.mime);
}

async function xlsxParseSheets(
  buf: ArrayBuffer
): Promise<{ name: string; rows: unknown[][] }[]> {
  
  const bytes = new Uint8Array(buf);
  // Judged by content: text (a CSV, whatever its name) is read cell by cell as written, never handed to the
  // workbook reader, which would turn 007 into 7 and rewrite long numbers and dates.
  if (sniffWorkbook(bytes) === "other") {
    if (bytes.includes(0)) throw new Error("This file is neither an Excel workbook nor a CSV text file.");
    const { rows } = csvToCells(decodeCsv(bytes).text);
    return [{ name: "Sheet1", rows: rows.map((row) => row.map(String)) }];
  }
  const wb = XLSX.read(bytes, { type: "array" });
  // raw: false gives each cell as Excel shows it, so a date prints as a date and not as its day count.
  return wb.SheetNames.map((name) => ({
    name,
    rows: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: false, defval: "" }),
  }));
}

async function xlsxWriteAoa(
  rows: unknown[][],
  options: { sheetName?: string } = {}
): Promise<Uint8Array> {
  
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, options.sheetName ?? "Sheet1");
  return new Uint8Array(XLSX.write(wb, { bookType: "xlsx", type: "array" }));
}

async function pdfBuildTextPages(
  pages: { width: number; height: number; lines: string[] }[],
  options: { fontSize?: number; margin?: number } = {}
): Promise<Uint8Array> {
  const fontSize = options.fontSize ?? 10;
  const margin = options.margin ?? 40;
  const lineHeight = fontSize * 1.4;
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (const p of pages) {
    const page = out.addPage([p.width, p.height]);
    let y = p.height - margin;
    for (const line of p.lines) {
      if (y < margin) break;
      page.drawText((line || "").substring(0, 200), {
        x: margin,
        y,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
      });
      y -= lineHeight;
    }
  }
  return out.save({ useObjectStreams: true });
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    let result: unknown;
    let transfer: Transferable[] = [];
    switch (msg.op) {
      case "sha256":
        result = await sha256Hex(msg.payload);
        break;
      case "countBytes":
        result = msg.payload.byteLength;
        break;
      case "textStats":
        result = textStats(msg.payload);
        break;
      case "pdfPageCount":
        result = await pdfPageCount(msg.payload);
        break;
      case "pdfRebuild": {
        const bytes = await pdfRebuild(msg.payload, msg.options);
        result = bytes;
        transfer = [bytes.buffer];
        break;
      }
      case "pdfAssembleFromJpegs": {
        const bytes = await pdfAssembleFromJpegs(msg.payload, msg.options);
        result = bytes;
        transfer = [bytes.buffer];
        break;
      }
      case "imageResize": {
        result = await imageResize(msg.payload, msg.options);
        break;
      }
      case "imageCompress": {
        result = await imageCompress(msg.payload, msg.options);
        break;
      }
      case "xlsxParseSheets": {
        result = await xlsxParseSheets(msg.payload);
        break;
      }
      case "xlsxWriteAoa": {
        const bytes = await xlsxWriteAoa(msg.payload, msg.options);
        result = bytes;
        transfer = [bytes.buffer];
        break;
      }
      case "pdfBuildTextPages": {
        const bytes = await pdfBuildTextPages(msg.payload, msg.options);
        result = bytes;
        transfer = [bytes.buffer];
        break;
      }
      default:
        throw new Error("unknown op");
    }
    (self as unknown as Worker).postMessage(
      { id: msg.id, ok: true, result } satisfies WorkerResponse,
      transfer
    );
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    } satisfies WorkerResponse);
  }
};

export {};

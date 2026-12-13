// Phase 2 | Output correctness audit.
//
// Phase 1 (audit-tools-functional.mjs) proves a result appears. This script
// downloads the actual output of the highest-traffic tools and checks the file
// itself: page counts, file signatures, image dimensions, smaller sizes,
// readable text, spreadsheet contents.
//
//   bun scripts/audit-tools-output.mjs                 # all specs
//   bun scripts/audit-tools-output.mjs --slug merge-pdf
//   bun scripts/audit-tools-output.mjs --mobile
//
// Writes tests/reports/tool-output-audit.json
import { mkdirSync, writeFileSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import os from "node:os";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
import * as XLSX from "xlsx";
import { PNG as PngReader } from "pngjs";
import { BarcodeFormat as ZxFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, QRCodeReader, RGBLuminanceSource } from "@zxing/library";

const args = process.argv.slice(2);
const flag = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i === -1 ? d : args[i + 1];
};
const has = (n) => args.includes(`--${n}`);
const onlySlugs = args.reduce((a, x, i) => (x === "--slug" ? [...a, args[i + 1]] : a), []);
const BASE = flag("base", "http://localhost:8080");
const MOBILE = has("mobile");
const WORKERS = Number(flag("workers", 3));
const SETTLE = Number(flag("settle", 60_000));

const FIX = (n) => path.resolve("tests/fixtures", n);
const PDF = FIX("sample.pdf"); // 3 pages, 595x842, real text
const PDF_COMPRESS = FIX("compression-sample.pdf"); // 3 image-heavy pages, used to test real size reduction
const PDF_OCR = FIX("ocr-scan.pdf"); // upright and rotated image-only pages with known printed text
const PNG = FIX("sample.png"); // 64x48
const JPG = FIX("sample.jpg");
const CSV = FIX("sample.csv");
const XLS = FIX("sample.xlsx");
const TXT = FIX("sample.txt");
const WEBP = FIX("sample.webp");
const GIF = FIX("sample.gif");
const BMP = FIX("sample.bmp");
const SVG = FIX("sample.svg");
const JSONF = FIX("sample.json");
const HALF = FIX("half.png"); // 8x4, left half black, right half white
const GRADIENT = FIX("gradient.png"); // 64x48, 3,072 different colours
const STEP = FIX("step.png"); // 40x4, left half grey 100, right half grey 200
const GREY64 = FIX("grey64.png"); // 4x4 of rgb(64,64,64)
const ALPHA = FIX("alpha.png"); // 4x2: two solid red columns, one half see-through green, one fully see-through
const QUAD_JPG = FIX("quad.jpg"); // 80x60 quadrants red, green, blue, yellow; 300 DPI
const QUAD_WEBP = FIX("quad.webp"); // 8x6 quadrants, stored exactly
const QUAD_BMP = FIX("quad.bmp"); // 8x6 quadrants
const QUAD_GIF = FIX("quad-3frames.gif"); // 8x6 quadrants, 3 frames
const PNG_NAMED_JPG = FIX("quad-named-png.jpg"); // a PNG with a .jpg name
const scanPng = (b, reader, hints) => { assert(isPng(b), "not a PNG"); const png = PngReader.sync.read(b); const grey = new Uint8ClampedArray(png.width * png.height); for (let i = 0; i < grey.length; i++) grey[i] = Math.round((png.data[i * 4] * 299 + png.data[i * 4 + 1] * 587 + png.data[i * 4 + 2] * 114) / 1000); const result = reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(grey, png.width, png.height))), hints); return { text: result.getText(), format: ZxFormat[result.getBarcodeFormat()], width: png.width, height: png.height }; };
const readPng = (b) => { assert(isPng(b), "not a PNG"); const png = PngReader.sync.read(b); return { width: png.width, height: png.height, at: (x, y) => Array.from(png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4)) }; };
const SIDEWAYS = FIX("sideways.jpg"); // stored 40x20 (left red, right blue) with turn marker 6
const PDF_BLANK = FIX("sample-blank.pdf"); // 1 text page + 1 blank page

// ---------- assertion helpers ----------
const isPdf = (b) => b.subarray(0, 5).toString("latin1") === "%PDF-";
const isPng = (b) => b[0] === 0x89 && b.subarray(1, 4).toString("latin1") === "PNG";
const isJpg = (b) => b[0] === 0xff && b[1] === 0xd8;
const isZip = (b) => b[0] === 0x50 && b[1] === 0x4b;
const isWebp = (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP";

async function pdfPages(b) {
  const doc = await PDFDocument.load(b, { ignoreEncryption: true });
  return doc.getPageCount();
}
async function pdfText(b) {
  const imported = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdfjs = imported.getDocument ? imported : imported.default;
  const task = pdfjs.getDocument({ data: Uint8Array.from(b), isEvalSupported: false, useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  try {
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => item.str || "").join(" "));
      page.cleanup();
    }
    return pages.join("\n");
  } finally {
    await doc.destroy();
  }
}
function pngSize(b) {
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function jpgSize(b) {
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error("no JPEG SOF marker");
}
const imgSize = (b) => (isPng(b) ? pngSize(b) : isJpg(b) ? jpgSize(b) : null);
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

// ---------- specs ----------
// files: fixtures to upload · clicks: button labels to press in order
// (a spec always ends by pressing Download) · check(buf, name) asserts.
const SPECS = [
  // -------- PDF core --------
  { slug: "merge-pdf", files: [PDF, PDF], clicks: [/merge/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 6, `expected 6 pages, got ${p}`); return `${p} pages`; } },
  { slug: "split-pdf", files: [PDF], clicks: [/split/i],
    check: async (b, n) => { if (isZip(b)) { const z = await JSZip.loadAsync(b); const c = Object.keys(z.files).filter((k) => k.endsWith(".pdf")).length; assert(c === 3, `expected 3 PDFs in zip, got ${c}`); return `zip of ${c} PDFs`; } assert(isPdf(b), "not a PDF/zip"); return `pdf ${await pdfPages(b)}p (${n})`; } },
  { slug: "compress-pdf", files: [PDF_COMPRESS], clicks: [/^Compress PDF$/i], waitForResult: "Your file is ready",
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `pages changed: ${p}`); assert(b.length < statSync(PDF_COMPRESS).size, `did not reduce size: ${b.length} vs ${statSync(PDF_COMPRESS).size}`); const text = await pdfText(b); assert(!text.includes("compression fixture page"), "source text remained searchable"); return `${p} pages; reduced ${statSync(PDF_COMPRESS).size - b.length} bytes; page text flattened`; } },
  ...[["optimize-pdf", /^Optimize PDF$/i], ["compress-images-pdf", /^Compress Images in PDF$/i], ["reduce-pdf-resolution", /^Reduce PDF Resolution$/i]].map(([slug, action]) => ({ slug, files: [PDF_COMPRESS], clicks: [action], waitForResult: "Your file is ready",
    check: async (b) => { assert(isPdf(b), "not a PDF"); const pages = await pdfPages(b); assert(pages === 3, `expected 3 pages, got ${pages}`); assert(b.length < statSync(PDF_COMPRESS).size, `did not reduce size: ${b.length} vs ${statSync(PDF_COMPRESS).size}`); const text = await pdfText(b); assert(!text.includes("compression fixture page"), "source text remained searchable"); return `${pages} pages; reduced ${statSync(PDF_COMPRESS).size - b.length} bytes; page text flattened`; } })),
  { slug: "ocr-pdf", files: [PDF_OCR], waitAfterUpload: 1000, waitForDownload: true, clicks: [/^make pdf searchable$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const pages = await pdfPages(b); assert(pages === 2, `expected 2 pages, got ${pages}`); const text = await pdfText(b); const headingCount = text.match(/DOCTOOLS\s+OCR\s+FIXTURE/gi)?.length ?? 0; assert(headingCount === 2, `expected recognized heading on both upright and rotated pages, got ${headingCount}`); assert(/Invoice\s+number\s+91827/i.test(text), "invoice number was not recognized"); assert(/Total:\s*42\.50/.test(text), "total was not recognized"); return "2 pages; upright and rotated scan text searchable"; } },
  { slug: "rotate-pdf", files: [PDF], clicks: [/^\+90° clockwise$/i, /^rotate pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const d = await PDFDocument.load(b); const r = d.getPage(0).getRotation().angle; assert(r % 360 !== 0, `page not rotated (${r}deg)`); return `rotated ${r}deg, ${d.getPageCount()} pages`; } },
  { slug: "remove-pages", files: [PDF], clicks: [/^page 2$/i, /^remove picked pages$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p < 3, `expected fewer than 3 pages, got ${p}`); return `${p} pages left`; } },
  { slug: "extract-pages", files: [PDF], steps: async (page) => {
      const picker = page.locator('main section[aria-labelledby="ts-input"]');
      await picker.getByRole("button", { name: "Page 1", exact: true }).waitFor({ state: "visible", timeout: 20_000 });
      await picker.getByRole("button", { name: "Page 1", exact: true }).click();
      await page.getByRole("button", { name: "Extract picked pages", exact: true }).waitFor({ state: "visible", timeout: 10_000 });
    }, clicks: [/^extract picked pages$/i], resultDownload: /Download extracted_sample\.pdf/i,
    check: async (b) => { if (isZip(b)) { const z = await JSZip.loadAsync(b); return `zip of ${Object.keys(z.files).length}`; } assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 1, `expected 1 extracted page, got ${p}`); return `${p} page`; } },
  { slug: "add-page-numbers", files: [PDF], clicks: [/add page numbers|add numbers/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `pages changed: ${p}`); return `${p} numbered pages`; } },
  { slug: "add-watermark", files: [PDF], clicks: [/watermark/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `pages changed: ${p}`); return `${p} pages watermarked`; } },
  { slug: "organize-pages", files: [PDF], clicks: [/save|apply|organi/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `pages changed: ${p}`); return `${p} pages`; } },
  { slug: "crop-pdf", files: [PDF], clicks: [/crop/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const d = await PDFDocument.load(b); const box = d.getPage(0).getCropBox(); assert(box.width < 595, `crop box not applied (${Math.round(box.width)})`); return `crop box ${Math.round(box.width)}x${Math.round(box.height)}pt`; } },
  { slug: "flatten-pdf", files: [PDF], clicks: [/flatten/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); return `${await pdfPages(b)} pages`; } },
  { slug: "repair-pdf", files: [PDF], clicks: [/repair/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `expected 3 pages, got ${p}`); return `${p} pages`; } },
  { slug: "protect-pdf", files: [PDF], clicks: [/protect|encrypt/i], fill: { password: "DocTools#2026" },
    check: async (b) => { assert(isPdf(b), "not a PDF"); return `${b.length}B protected PDF`; } },
  { slug: "pdf-metadata-editor", files: [PDF], clicks: [/save|apply|update/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); return `${await pdfPages(b)} pages`; } },
  { slug: "add-header-footer", files: [PDF], fillTextInputs: true, clicks: [/^add header(?:\/| and )footer$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `pages changed: ${p}`); return `${p} pages`; } },
  { slug: "pdf-page-size-changer", files: [PDF], clicks: [/change|apply|resize/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const d = await PDFDocument.load(b); const { width, height } = d.getPage(0).getSize(); return `${Math.round(width)}x${Math.round(height)}pt`; } },

  // -------- PDF conversions --------
  { slug: "pdf-to-jpg", files: [PDF], clicks: [/^save as jpg$/i],
    check: async (b) => { if (isZip(b)) { const z = await JSZip.loadAsync(b); const c = Object.keys(z.files).filter((k) => /\.(jpe?g|png)$/i.test(k)).length; assert(c === 3, `expected 3 images, got ${c}`); return `zip of ${c} images`; } assert(isJpg(b) || isPng(b), "not an image"); const s = imgSize(b); assert(s.w > 100, `tiny image ${s.w}x${s.h}`); return `${s.w}x${s.h}`; } },
  { slug: "pdf-to-word", files: [PDF], clicks: [/^convert to word$/i],
    check: async (b) => { assert(isZip(b), "not a .docx"); const z = await JSZip.loadAsync(b); const x = await z.file("word/document.xml")?.async("string"); assert(x, "no document part"); assert(/quick brown fox/i.test(x), "text missing"); const breaks = (x.match(/<w:pageBreakBefore\/>/g) ?? []).length; assert(breaks === 2, `expected 2 page starts, got ${breaks}`); return `docx, ${(x.match(/<w:p>/g) ?? []).length} paragraphs`; } },
  { slug: "pdf-to-excel", files: [PDF], clicks: [/^convert to excel$/i],
    check: async (b) => { assert(isZip(b), "not an .xlsx"); const z = await JSZip.loadAsync(b); const sheets = Object.keys(z.files).filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).length; assert(sheets === 3, `expected 3 sheets, got ${sheets}`); const book = XLSX.read(b); const rows = XLSX.utils.sheet_to_json(book.Sheets["Page 2"], { header: 1 }); assert(rows.length === 2 && /quick brown fox/i.test(String(rows[1][0])), `unexpected rows on Page 2: ${JSON.stringify(rows)}`); return `xlsx, ${sheets} sheets`; } },
  { slug: "pdf-to-ppt", files: [PDF], clicks: [/^convert to powerpoint$/i],
    check: async (b) => { assert(isZip(b), "not a .pptx"); const z = await JSZip.loadAsync(b); const slides = Object.keys(z.files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).length; assert(slides === 3, `expected 3 slides, got ${slides}`); const pic = await z.file("ppt/media/image1.jpg")?.async("nodebuffer"); assert(pic && isJpg(pic), "slide picture is not a JPG"); const sz = imgSize(pic); assert(sz.w > 1000, `page picture only ${sz.w}px wide`); return `pptx, ${slides} slides, ${sz.w}x${sz.h}`; } },

  // -------- into PDF --------
  { slug: "jpg-to-pdf", files: [PNG, JPG], clicks: [/^convert \d+ (?:images?|pictures?) to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 2, `expected 2 pages, got ${p}`); return `${p} pages`; } },
  { slug: "excel-to-pdf", files: [FIX("orders.xlsx")], clicks: [/^convert to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const t = await pdfText(b); assert(t.trim().length > 20, "no cell text in the PDF"); return `${await pdfPages(b)} pages, cell text read back`; } },
  { slug: "ppt-to-pdf", files: [FIX("deck.pptx")], clicks: [/^convert to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 4, `expected 4 slides as pages, got ${p}`); const t = await pdfText(b); assert(/Alpha/.test(t) && /Gamma/.test(t), `slide text missing: ${t.slice(0, 80)}`); return `${p} pages, slide text read back`; } },
  { slug: "html-to-pdf", typeText: "<h1>DocTools</h1><p>The quick brown fox.</p><ul><li>One</li><li>Two</li></ul>", clicks: [/^use this html$/i, /^convert to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const t = await pdfText(b); assert(/DocTools/.test(t) && /quick brown fox/.test(t) && /Two/.test(t), `text missing: ${t.slice(0, 80)}`); return `${await pdfPages(b)} page, text read back`; } },
  { slug: "word-to-pdf", files: [FIX("pictures.docx")], clicks: [/^convert to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const t = await pdfText(b); assert(/pictures/i.test(t), `document text missing: ${t.slice(0, 80)}`); return `${await pdfPages(b)} page, text read back`; } },
  { slug: "email-to-pdf", files: [FIX("sample.eml")], clicks: [/^convert to pdf$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const t = await pdfText(b); assert(/Caf\u00e9 menu for May/.test(t) && /Anna M\u00fcller/.test(t) && /Bob/.test(t), `email text missing: ${t.slice(0, 120)}`); return `${await pdfPages(b)} page, headers and text read back`; } },
  { slug: "scan-to-pdf", files: [PNG], clicks: [/^create pdf from \d+ pages?$/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); return `${await pdfPages(b)} pages`; } },

  { slug: "sign-pdf", files: [PDF], clicks: [/^add signature marks$/i],
    steps: async (page) => {
      await page.getByLabel("Name on signing record").fill("Test Signer");
      await page.getByRole("group", { name: "Signature style for signer 1" }).getByRole("button", { name: "Type signature" }).click();
      await page.getByLabel("Typed signature").fill("Test Signature");
    },
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 4, `expected 3 pages + disclosure, got ${p}`); const doc = await PDFDocument.load(b); assert(doc.getPageCount() === 4, "missing disclosure page"); return `${p} pages | visible marks, not cryptographically signed`; } },
  { slug: "pdf-to-pdfa", files: [PDF], clicks: [/prepare/i],
    check: async (b) => { assert(isPdf(b), "not a PDF"); const p = await pdfPages(b); assert(p === 3, `expected 3 pages, got ${p}`); const text = await pdfText(b); assert(/DocTools sample page 1/.test(text), "source page text was not preserved"); const doc = await PDFDocument.load(b); assert(/Archival metadata preparation/.test(doc.getCreator()), "metadata preparation label missing"); return `${p} readable pages; metadata preparation only`; } },
  { slug: "edit-pdf", files: [PDF], fillTextInputs: false, clicks: [/^add text annotations$/i],
    steps: async (page) => { await page.getByLabel("Text to add").first().fill("QA annotation"); },
    check: async (b) => { assert(isPdf(b), "not a PDF"); assert((await pdfPages(b)) === 3, "page count changed"); const text = await pdfText(b); assert(text.includes("QA annotation"), "added annotation is not readable"); assert(text.includes("DocTools sample page 1"), "original text was lost"); return "annotation readable; source text preserved"; } },
  { slug: "replace-text-pdf", files: [PDF], clicks: [/^cover text and add replacements$/i],
    steps: async (page) => {
      const preview = page.locator('img[alt="PDF page 1 preview"]');
      await preview.waitFor({ state: "visible", timeout: 20_000 });
      await preview.scrollIntoViewIfNeeded();
      const box = await preview.boundingBox();
      assert(box, "page preview has no bounds");
      await page.mouse.move(box.x + box.width * 0.07, box.y + box.height * 0.065);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.60, box.y + box.height * 0.14, { steps: 8 });
      await page.mouse.up();
      await page.getByLabel("Replacement text").first().fill("Revised title");
    },
    check: async (b) => { assert(isPdf(b), "not a PDF"); assert((await pdfPages(b)) === 3, "page count changed"); const text = await pdfText(b); assert(text.includes("Revised title"), "replacement text is missing"); assert(!text.includes("DocTools sample page 1"), "original page text remains searchable"); return "replacement readable; source page text flattened"; } },
  ...["remove-watermark-pdf", "remove-background-pdf"].map((slug) => ({ slug, files: [PDF], clicks: [/^cover selected areas$/i],
    steps: async (page) => {
      const preview = page.locator('img[alt="PDF page 1 preview"]');
      await preview.waitFor({ state: "visible", timeout: 20_000 });
      await preview.scrollIntoViewIfNeeded();
      const box = await preview.boundingBox();
      assert(box, "page preview has no bounds");
      await page.mouse.move(box.x + box.width * 0.07, box.y + box.height * 0.065);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.60, box.y + box.height * 0.14, { steps: 8 });
      await page.mouse.up();
    },
    check: async (b) => { assert(isPdf(b), "not a PDF"); assert((await pdfPages(b)) === 3, "page count changed"); const text = await pdfText(b); assert(!text.includes("DocTools sample page 1"), "source page text remains searchable"); return "3 pages flattened; no source text is searchable"; } })),

  // -------- images --------
  // -------- converter, HEIC, resize, enlarge and crop on the shared picture engine --------
  ...[
    ["image-converter", PNG, [/^Convert to JPG$/], "sample.jpg", (b) => { assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 64 && z.h === 48, `size ${z.w}x${z.h}`); return "jpg 64x48"; }],
    ["heic-to-jpg", FIX("quad.heic"), [/^Convert to JPG$/], "quad.jpg", (b) => { assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 64 && z.h === 48, `size ${z.w}x${z.h}`); return "jpg 64x48 from a real HEIC"; }],
    ["heic-to-png", FIX("quad.heic"), [/^Convert to PNG$/], "quad.png", (b) => { const p = readPng(b); assert(p.width === 64 && p.height === 48, "size changed"); const [r, g, bl] = p.at(4, 4), w = p.at(60, 44); assert(r > 235 && g < 25 && bl < 25 && Math.min(...w) > 235, `corners should be red and white, got ${[r, g, bl]} and ${w}`); return "png 64x48, red and white corners"; }],
    ["image-resizer", PNG, [/^Square 1080/, /^Resize$/], "sample-1080x1080.png", (b) => { const z = pngSize(b); assert(z.w === 1080 && z.h === 1080, `size ${z.w}x${z.h}`); return "filled 1080x1080"; }],
    ["image-upscaler", PNG, [/^Enlarge$/], "sample-2x.png", (b) => { const z = pngSize(b); assert(z.w === 128 && z.h === 96, `size ${z.w}x${z.h}`); return "128x96"; }],
    ["image-cropper", PNG, [/^1:1$/, /^Crop$/], "sample-cropped.png", (b) => { const z = pngSize(b); assert(z.w === 48 && z.h === 48, `size ${z.w}x${z.h}`); return "centred square 48x48"; }],
  ].map(([slug, fixture, clicks, wantName, look]) => ({ slug, files: [fixture], waitAfterUpload: 1200, clicks, waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === wantName, `unexpected download name: ${name}`); return look(b); } })),
  // -------- background removal, text, collage and story on the shared picture engine --------
  ...[
    ["remove-background", [FIX("subject.png")], [/^Remove background$/], "subject-no-background.png", (b) => { const p = readPng(b); assert(p.width === 400 && p.height === 300, "size changed"); assert(p.at(350, 20)[3] === 0, "background still there"); const s = p.at(120, 150), hole = p.at(200, 150); assert(s[0] === 230 && s[1] === 60 && s[3] === 255, `subject changed: ${s}`); assert(hole[3] === 255, "enclosed white should stay"); return "background see-through, subject and enclosed white kept"; }],
    ["add-text-to-photo", [PNG], [/^Add text$/], "sample-text.png", (b) => { const z = pngSize(b); assert(z.w === 64 && z.h === 48, `size ${z.w}x${z.h}`); return "64x48 with text"; }],
    ["photo-collage", [PNG, FIX("quad.png")], [/^Make collage of 2 pictures$/], "collage.png", (b) => { const z = pngSize(b); assert(z.w === 1224 && z.h === 616, `size ${z.w}x${z.h}`); return "two cells, 1224x616"; }],
    ["instagram-story-maker", [PNG], [/^Make story$/], "sample-story.png", (b) => { const z = pngSize(b); assert(z.w === 1080 && z.h === 1920, `size ${z.w}x${z.h}`); return "1080x1920"; }],
  ].map(([slug, files, clicks, wantName, look]) => ({ slug, files, waitAfterUpload: 1200, clicks, waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === wantName, `unexpected download name: ${name}`); return look(b); } })),

  // -------- data --------
  // Workbook tools: the downloaded file is opened and its cells compared with tests/fixtures/orders.xlsx.
  { slug: "csv-to-excel", files: [FIX("codes.csv")], clicks: [/^Convert to Excel$/], waitForResult: "separator read as semicolon",
    check: async (b, name) => { assert(name === "codes.xlsx", `unexpected download name: ${name}`); const s = XLSX.read(b, { type: "buffer" }).Sheets.Sheet1; assert(s.A2.t === "s" && s.A2.v === "007", "007 lost its zeros"); assert(s.B2.t === "n" && s.B2.v === 2, "2 is not a number cell"); assert(s.C2.t === "s" && s.C2.v === "12345678901234567890", "long ID changed"); assert(s.B3.v === -1.5 && s.C3.t === "s" && s.C3.v === "=x" && !s.C3.f, "formula text became a formula"); return "codes kept, numbers typed"; } },
  { slug: "excel-to-csv", files: [FIX("orders.xlsx")], clicks: [/^Convert to CSV$/], waitForResult: "1 hidden sheet included",
    check: async (b, name) => { assert(name === "excel-to-csv.zip" && isZip(b), `unexpected download: ${name}`); const z = await JSZip.loadAsync(b); assert(Object.keys(z.files).sort().join("|") === "orders - Hidden.csv|orders - Orders.csv|orders - Sum 2024.csv", `files: ${Object.keys(z.files)}`); const t = await z.file("orders - Orders.csv").async("string"); const want = 'id,name,when,price,total\r\n007,"Ana, ""A""",2024-03-05,0.1,0.30000000000000004\r\n008,\'=cmd,2024-12-31 13:45:00,-1234.5,-3703.5\r\n'; assert(t.replace(/^\uFEFF/, "") === want, `csv differs: ${JSON.stringify(t)}`); return "3 sheets, dates and digits kept"; } },
  { slug: "excel-to-json", files: [FIX("orders.xlsx")], clicks: [/^Convert to JSON$/], waitForResult: "2 rows from 3 sheets",
    check: async (b, name) => { assert(name === "orders.json", `unexpected download name: ${name}`); const j = JSON.parse(b.toString("utf8")); assert(JSON.stringify(j.Orders[0]) === JSON.stringify({ id: "007", name: 'Ana, "A"', when: "2024-03-05", price: 0.1, total: 0.30000000000000004 }), `row differs: ${JSON.stringify(j.Orders[0])}`); assert(j.Orders[1].when === "2024-12-31 13:45:00" && j.Hidden.length === 0 && j["Sum 2024"].length === 0, "other rows differ"); return "dates as text, numbers exact"; } },
  { slug: "excel-sheet-splitter", files: [FIX("orders.xlsx")], clicks: [/^Split sheets$/], waitForResult: "3 sheets saved as separate workbooks",
    check: async (b, name) => { assert(name === "excel-sheet-splitter.zip" && isZip(b), `unexpected download: ${name}`); const z = await JSZip.loadAsync(b); assert(Object.keys(z.files).sort().join("|") === "Hidden.xlsx|Orders.xlsx|Sum 2024.xlsx", `files: ${Object.keys(z.files)}`); const wb = XLSX.read(await z.file("Orders.xlsx").async("nodebuffer"), { type: "buffer", cellNF: true, cellFormula: true }); const s = wb.Sheets.Orders; assert(wb.SheetNames.length === 1 && s.C2.v === 45356 && s.C2.w === "2024-03-05", `date lost its format: ${JSON.stringify(s.C2)}`); assert(s.D2.w === "10.00%" && s.E2.f === "D2*3" && s.A2.v === "007", "format, formula or code lost"); return "each sheet alone, dates and formulas kept"; } },
  { slug: "excel-sheet-merger", files: [FIX("orders.xlsx"), FIX("orders.xlsx")], clicks: [/^Merge 2 workbooks$/], waitForResult: "6 sheets from 2 workbooks",
    check: async (b, name) => { assert(name === "merged-workbook.xlsx", `unexpected download name: ${name}`); const wb = XLSX.read(b, { type: "buffer", cellNF: true, cellFormula: true }); assert(wb.SheetNames.join("|") === "Orders|Sum 2024|Hidden|Orders (2)|Sum 2024 (2)|Hidden (2)", `sheets: ${wb.SheetNames}`); assert(wb.Workbook.Sheets.map((x) => x.Hidden).join("") === "001001", "hidden state lost"); assert(wb.Sheets["Orders (2)"].C3.w === "12/31/24 13:45" && wb.Sheets["Sum 2024 (2)"].B1.f === "SUM(Orders!D2:D3)", "date or formula lost"); return "6 sheets, hidden kept hidden"; } },
  { slug: "excel-formula-extractor", files: [FIX("orders.xlsx")], clicks: [/^List formulas$/], waitForResult: "3 formulas on 2 of 3 sheets.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "formulas.csv", `unexpected download name: ${name}`); for (const line of ["Sheet,Cell,Formula,Kind,Saved result", "Orders,E2,'=D2*3,Formula,0.3", "Sum 2024,B1,'=SUM(Orders!D2:D3),Formula,'-1234.4"]) assert(t.includes(line), `missing: ${line}`); return "3 formulas listed"; } },
  // -------- Phase 5 extension (top 60) --------
  // Office compressors: every picture the document points at must still be there, under the same name and type.
  ...[["word-compressor", "pictures.docx", "word/_rels/document.xml.rels", "word/"], ["ppt-compressor", "pictures.pptx", "ppt/slides/_rels/slide1.xml.rels", "ppt/slides/"]].map(([slug, fixture, rels, base]) => ({ slug, files: [FIX(fixture)], waitAfterUpload: 800, clicks: [/^Compress$/], waitForResult: "2 of 2 pictures made smaller",
    check: async (b, name) => { const before = readFileSync(FIX(fixture)); assert(name === fixture.replace(".", "-compressed.") && isZip(b), `unexpected download: ${name}`); assert(b.length < before.length, `not smaller: ${b.length} vs ${before.length}`); const was = await JSZip.loadAsync(before), now = await JSZip.loadAsync(b); assert(Object.keys(now.files).filter((n) => !n.endsWith("/")).sort().join("|") === Object.keys(was.files).filter((n) => !n.endsWith("/")).sort().join("|"), "the files inside changed"); const targets = [...(await now.file(rels).async("string")).matchAll(/Target="([^"]*media\/[^"]+)"/g)].map((m) => path.posix.normalize(base + m[1])); assert(targets.length === 2, `expected 2 picture links, got ${targets.length}`); for (const t of targets) { const data = await now.file(t)?.async("nodebuffer"); assert(data, `picture ${t} is missing`); assert(t.endsWith(".png") ? isPng(data) : isJpg(data), `${t} is not the type its name says`); } return `${before.length}B to ${b.length}B, both pictures in place`; } })),
  // Word and PowerPoint splitters and converters: results must be real Office files that hold only their own part.
  { slug: "word-splitter", files: [FIX("chapters.docx")], waitForUpload: "This gives 4 Word files:", clicks: [/^Split$/], waitForResult: "ZIP with 4 Word files",
    check: async (b, name) => { assert(name === "word-splitter.zip" && isZip(b), `unexpected download: ${name}`); const z = await JSZip.loadAsync(b); const names = Object.keys(z.files).sort(); assert(names.join("|") === "chapters-1-Start.docx|chapters-2-Café-Co-first.docx|chapters-3-Second-part.docx|chapters-4-Ünïcode-日本語.docx", `files: ${names}`); const media = []; for (const n of names) { const d = await JSZip.loadAsync(await z.file(n).async("nodebuffer")); const xml = await d.file("word/document.xml").async("string"); assert((xml.match(/<w:sectPr/g) || []).length === 1, `${n}: page settings`); media.push(Object.keys(d.files).filter((f) => f.startsWith("word/media/") && !f.endsWith("/")).length); if (n.includes("-2-")) assert(xml.includes("Details") && !xml.includes("Second part") && !xml.includes("landscape"), "part 2 holds the wrong text or page shape"); if (n.includes("-3-")) assert(xml.includes("landscape"), "part 3 lost its wide pages"); } assert(media.join("") === "0110", `pictures per part: ${media}`); return "4 Word files, each with its own text, pictures and page shape"; } },
  { slug: "word-page-extractor", files: [FIX("chapters.docx")], waitForUpload: "Parts to keep: 0 of 4 ticked", steps: async (page) => { await page.getByRole("checkbox", { name: "2. Café & Co <first>" }).click(); await page.getByRole("checkbox", { name: "4. Ünïcode 日本語" }).click(); await page.getByText("Parts to keep: 2 of 4 ticked").waitFor(); }, clicks: [/^Extract$/], waitForResult: "2 of 4 parts kept",
    check: async (b, name) => { assert(name === "chapters-extract.docx" && isZip(b), `unexpected download: ${name}`); const d = await JSZip.loadAsync(b); const xml = await d.file("word/document.xml").async("string"); assert(xml.includes("Café &amp; Co") && xml.includes("Last chapter text.") && !xml.includes("Wide page text") && !xml.includes("Opening note"), "wrong parts kept"); assert(Object.keys(d.files).filter((f) => f.startsWith("word/media/") && !f.endsWith("/")).length === 1, "pictures of left-out parts are still in the file"); return "ticked parts only, one picture"; } },
  { slug: "word-to-txt", files: [FIX("chapters.docx")], waitAfterUpload: 800, clicks: [/^Convert to TXT$/], waitForResult: "lines of text",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "chapters.txt", `unexpected download: ${name}`); assert(t.startsWith("Opening note before any heading.\nCafé & Co <first>\nName:\tAda\nsecond line 3 < 5\n"), `start: ${JSON.stringify(t.slice(0, 90))}`); assert(t.includes("A1\tB1\nA2\tB2\n- First item\n- Second item\n") && t.endsWith("Last chapter text.\n"), "table, list or ending wrong"); return "text, tabs, table rows and list items"; } },
  { slug: "word-to-html", files: [FIX("chapters.docx")], waitAfterUpload: 800, clicks: [/^Convert to HTML$/], waitForResult: "a complete page",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "chapters.html" && t.startsWith("<!DOCTYPE html>"), `unexpected download: ${name}`); assert(t.includes("<title>chapters</title>") && t.includes("<h1>Café &amp; Co &lt;first&gt;") && t.includes("<h2>Details</h2>") && t.includes("<li>First item</li>") && /<td>\s*<p>A1<\/p>\s*<\/td>/.test(t), "heading, list or table missing"); assert((t.match(/<img [^>]*src="data:image\/png;base64,/g) || []).length === 2, "pictures missing"); return "headings, list, table, 2 pictures"; } },
  { slug: "word-to-png", files: [FIX("chapters.docx")], waitAfterUpload: 800, clicks: [/^Convert to PNG$/], waitForResult: "one picture of 1600 x",
    check: async (b, name) => { assert(name === "chapters.png" && isPng(b), `unexpected download: ${name}`); const p = PngReader.sync.read(b); assert(p.width === 1600 && p.height > 800, `size ${p.width}x${p.height}`); let dark = 0, red = 0, blue = 0; for (let i = 0; i < p.data.length; i += 4) { const [r, g, bl] = [p.data[i], p.data[i + 1], p.data[i + 2]]; if (r < 60 && g < 60 && bl < 60) dark++; else if (r > 200 && g < 60 && bl < 60) red++; else if (bl > 200 && r < 60 && g < 90) blue++; } assert(p.data[0] === 255 && p.data[1] === 255 && p.data[2] === 255, "background is not white"); assert(dark > 2000 && red > 2000 && blue > 2000, `text ${dark}, red picture ${red}, blue picture ${blue}`); let lastInk = 0; for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x += 3) if (p.data[(y * p.width + x) * 4] < 60) { lastInk = y; break; } const gap = p.height - lastInk; assert(gap > 40 && gap < 220, `the picture ends ${gap} pixels below the last line: cut off or padded`); return `${p.width}x${p.height}, text and both pictures drawn`; } },
  { slug: "word-to-jpg", files: [FIX("chapters.docx")], waitAfterUpload: 800, clicks: [/^Convert to JPG$/], waitForResult: "one picture of 1600 x",
    check: async (b, name) => { assert(name === "chapters.jpg" && isJpg(b), `unexpected download: ${name}`); const z = imgSize(b); assert(z.w === 1600 && z.h > 800, `size ${z.w}x${z.h}`); return `${z.w}x${z.h} JPG`; } },
  { slug: "ppt-splitter", files: [FIX("deck.pptx")], waitForUpload: "4 slides, in the order they are shown:", clicks: [/^Split$/], waitForResult: "ZIP with 4 PowerPoint files",
    check: async (b, name) => { assert(name === "ppt-splitter.zip" && isZip(b), `unexpected download: ${name}`); const z = await JSZip.loadAsync(b); const names = Object.keys(z.files).sort(); assert(names.join("|") === "deck-slide-1-Alpha-one.pptx|deck-slide-2-Delta.pptx|deck-slide-3-Beta-two.pptx|deck-slide-4-Gamma.pptx", `files: ${names}`); const media = []; for (const n of names) { const d = await JSZip.loadAsync(await z.file(n).async("nodebuffer")); const inside = Object.keys(d.files); assert(inside.filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length === 1, `${n}: more than one slide inside`); assert(!inside.includes("docProps/thumbnail.jpeg"), `${n}: old preview picture kept`); assert(((await d.file("ppt/presentation.xml").async("string")).match(/<p:sldId /g) || []).length === 1, `${n}: slide list`); media.push(inside.filter((f) => f.startsWith("ppt/media/") && !f.endsWith("/")).length); } assert(media.join("") === "0012", `pictures per file: ${media}`); return "4 presentations of one slide, in shown order"; } },
  { slug: "ppt-to-images", files: [FIX("deck.pptx")], waitAfterUpload: 800, clicks: [/^Save pictures$/], waitForResult: "2 pictures; 2 on slides; saved exactly as stored",
    check: async (b, name) => { assert(name === "ppt-to-images.zip" && isZip(b), `unexpected download: ${name}`); const z = await JSZip.loadAsync(b); assert(Object.keys(z.files).sort().join("|") === "slide-3-picture-1.png|slide-4-picture-1.png", `files: ${Object.keys(z.files)}`); const src = await JSZip.loadAsync(readFileSync(FIX("deck.pptx"))); const stored = (await Promise.all(["ppt/media/image1.png", "ppt/media/image2.png"].map((n) => src.file(n).async("nodebuffer")))).map((x) => x.toString("hex")).sort(); const got = (await Promise.all(Object.keys(z.files).map((n) => z.file(n).async("nodebuffer")))).map((x) => x.toString("hex")).sort(); assert(stored.join() === got.join(), "a picture differs from the stored one"); return "2 pictures, byte for byte as stored"; } },
  { slug: "bulk-pdf-compression", files: [PDF_COMPRESS, PDF], clicks: [/^Compress 2 PDFs$/i], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(isZip(b), `expected a ZIP, got ${name}`); const z = await JSZip.loadAsync(b); const names = Object.keys(z.files).sort(); assert(names.length === 2, `files: ${names}`); for (const [n, src] of [["compressed_compression-sample.pdf", PDF_COMPRESS], ["compressed_sample.pdf", PDF]]) { const data = await z.file(n)?.async("nodebuffer"); assert(data && isPdf(data), `${n} missing or not a PDF`); assert(data.length <= statSync(src).size, `${n} is larger than its original`); assert((await pdfPages(data)) === 3, `${n} page count changed`); } return "2 PDFs, none larger than its original"; } },
  // Compressors: the result must open, keep its pixel size, be smaller, and never be a larger file of the same type.
  { slug: "jpg-compressor", files: [FIX("compression-noise.jpg")], waitAfterUpload: 800, clicks: [/^Compress$/], waitForResult: "JPG quality 75",
    check: async (b, name) => { assert(name === "compression-noise-compressed.jpg" && isJpg(b), `unexpected download: ${name}`); const z = imgSize(b); assert(z.w === 1190 && z.h === 1190, `size ${z.w}x${z.h}`); assert(b.length < statSync(FIX("compression-noise.jpg")).size, "not smaller"); return `${b.length}B, smaller`; } },
  { slug: "jpg-compressor", id: "jpg-compressor-kept", files: [JPG], waitAfterUpload: 800, clicks: [/^Compress$/], waitForResult: "could not be made smaller with these settings",
    check: async (b, name) => { assert(name === "sample.jpg", `unexpected download name: ${name}`); assert(b.equals(readFileSync(JPG)), "the original was not returned unchanged"); return "original returned unchanged"; } },
  { slug: "png-compressor", files: [FIX("ocr-scan.png")], waitAfterUpload: 800, clicks: [/^Compress$/], waitForResult: "every pixel kept, stored with a palette of 236 colours",
    check: async (b, name) => { const before = readFileSync(FIX("ocr-scan.png")); assert(name === "ocr-scan-compressed.png" && isPng(b), `unexpected download: ${name}`); const x = readPng(b), y = readPng(before); assert(x.width === y.width && x.height === y.height, "size changed"); for (let yy = 3; yy < y.height; yy += 97) for (let xx = 0; xx < y.width; xx += 3) assert(x.at(xx, yy).join() === y.at(xx, yy).join(), `pixel ${xx},${yy} changed`); assert(b.length < before.length, `not smaller: ${b.length} vs ${before.length}`); return `${before.length}B to ${b.length}B, pixels equal`; } },
  { slug: "webp-compressor", files: [FIX("compression-noise.jpg")], waitAfterUpload: 800, clicks: [/^Compress$/], waitForResult: "WebP quality 75",
    check: async (b, name) => { assert(name === "compression-noise-compressed.webp" && isWebp(b), `unexpected download: ${name}`); return `${b.length}B WebP`; } },
  { slug: "image-compressor", files: [FIX("compression-noise.jpg"), FIX("alpha.png")], waitAfterUpload: 800, clicks: [/^Compress 2 pictures$/], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(isZip(b), `expected a ZIP, got ${name}`); const z = await JSZip.loadAsync(b); const names = Object.keys(z.files).sort(); assert(names.includes("compression-noise-compressed.jpg"), `files: ${names}`); const png = names.find((n) => n.endsWith(".png")); assert(png, `no PNG in ${names}`); assert(isPng(await z.file(png).async("nodebuffer")) && isJpg(await z.file("compression-noise-compressed.jpg").async("nodebuffer")), "wrong types inside"); return names.join(", "); } },
  { slug: "remove-image-metadata", files: [FIX("meta.jpg")], waitAfterUpload: 800, clicks: [/^Remove metadata$/], waitForResult: "the location where it was taken is gone",
    check: async (b, name) => { assert(name === "meta-clean.jpg" && isJpg(b), `unexpected download: ${name}`); const t = b.toString("latin1"); for (const word of ["TestCam", "Model X", "Ana Writer", "2024:03:05", "shot for the audit"]) assert(!t.includes(word), `still holds ${word}`); const before = readFileSync(FIX("meta.jpg")); const scan = (x) => x.subarray(x.indexOf(Buffer.from([0xff, 0xda]))); assert(scan(b).equals(scan(before)), "picture data changed"); return "hidden information gone, picture data identical"; } },
  { slug: "image-metadata-viewer", files: [FIX("meta.jpg")], waitAfterUpload: 800, clicks: [/^View metadata$/], waitForResult: "meta.jpg holds the place where it was taken",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "picture-information.csv", `unexpected download name: ${name}`); for (const line of ['Location: Where it was taken,"48.858200, -2.294500 (latitude, longitude)"', "Camera: Camera model,Model X", "Date: Taken,2024:03:05 13:45:00", "Camera: Aperture,f/2.8"]) assert(t.includes(line), `missing: ${line}`); return "location, camera and date listed"; } },
  { slug: "image-color-palette", files: [HALF], waitAfterUpload: 800, clicks: [/^Find colours$/], waitForResult: "half.png has 2 colours in all; each is listed exactly.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "palette.csv", `unexpected download name: ${name}`); for (const line of ['#000000,"rgb(0, 0, 0)",50.00%,16', '#FFFFFF,"rgb(255, 255, 255)",50.00%,16']) assert(t.includes(line), `missing: ${line}`); return "two colours at 50% each"; } },
  ...[["unlock-pdf", PDF, [/^unlock (?:\d+ )?pdfs?$/i]], ["pdf-blank-page-remover", PDF_BLANK, [/^remove blank pages$/i]], ["pdf-bookmark-editor", PDF, [/add bookmark/i, /save bookmarks/i]]].map(([slug, f, clicks]) => ({ slug, files: [f], clicks, fillTextInputs: slug === "pdf-bookmark-editor",
    check: async (b) => { assert(isPdf(b) || isZip(b), "not a PDF"); return isPdf(b) ? `${await pdfPages(b)} pages` : "zip"; } })),
  ...[
    ["md5-generator", "900150983cd24fb0d6963f7d28e17f72", 32],
    ["sha1-generator", "a9993e364706816aba3e25717850c26c9cd0d89d", 40],
    ["sha256-generator", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", 64],
    ["sha512-generator", "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f", 128],
  ].map(([slug, expected, length]) => ({
    slug,
    clicks: [/^generate (md5|sha-(1|256|512))$/i],
    typeText: "abc",
    check: async (b) => {
      const actual = b.toString("utf8").trim();
      assert(actual === expected, `expected known ${slug} vector, got ${actual}`);
      assert(actual.length === length, `expected ${length} hex characters, got ${actual.length}`);
      return `${length}-character digest matches the abc known-answer vector`;
    },
  })),
  { slug: "password-generator", clicks: [/^Generate password$/i, /^Download result$/i],
    check: async (b, name) => {
      const passwords = b.toString("utf8").trim().split("\n");
      assert(name === "passwords.txt", `unexpected download name: ${name}`);
      assert(passwords.length === 1, `expected one password, got ${passwords.length}`);
      assert(passwords[0].length === 16, `expected 16 characters, got ${passwords[0].length}`);
      assert(/[A-Z]/.test(passwords[0]) && /[a-z]/.test(passwords[0]) && /\d/.test(passwords[0]) && /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(passwords[0]), "password is missing a selected character type");
      return "16-character download includes all four selected character sets";
    } },
  { slug: "string-escape", typeText: 'line 1\n"quoted" \\path\t', clicks: [/^Escape$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "escaped-string.txt", `unexpected download name: ${name}`); assert(text === 'line 1\\n\\"quoted\\" \\\\path\\t', `escaped content mismatch: ${JSON.stringify(text)}`); return "quotes, backslashes, newline, and tab escapes verified"; } },
  { slug: "string-unescape", typeText: 'line 1\\n\\"quoted\\" \\\\path\\t', clicks: [/^Unescape$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unescaped-string.txt", `unexpected download name: ${name}`); assert(text === 'line 1\n"quoted" \\path\t', `unescaped content mismatch: ${JSON.stringify(text)}`); return "quotes, backslashes, newline, and tab round-trip verified"; } },
  { slug: "url-encoder", typeText: "hello world/こんにちは 🌍", clicks: [/^Encode URL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "url-encoded.txt", `unexpected download name: ${name}`); assert(text === "hello%20world%2F%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF%20%F0%9F%8C%8D", `encoded content mismatch: ${text}`); return "Unicode URL-component encoding verified"; } },
  { slug: "url-decoder", typeText: "hello%20world%2F%E3%81%93%E3%82%93%E3%81%AB%E3%81%A1%E3%81%AF%20%F0%9F%8C%8D", clicks: [/^Decode URL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "url-decoded.txt", `unexpected download name: ${name}`); assert(text === "hello world/こんにちは 🌍", `decoded content mismatch: ${JSON.stringify(text)}`); return "Unicode URL-component round-trip verified"; } },
  { slug: "base64-encoder", typeText: "Hello, 世界 🌍", clicks: [/^Encode to Base64$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "base64-encoded.txt", `unexpected download name: ${name}`); assert(text === "SGVsbG8sIOS4lueVjCDwn4yN", `encoded content mismatch: ${text}`); return "UTF-8 Base64 encoding verified"; } },
  { slug: "base64-decoder", typeText: "SGVsbG8sIOS4lueVjCDwn4yN", clicks: [/^Decode Base64$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "base64-decoded.txt", `unexpected download name: ${name}`); assert(text === "Hello, 世界 🌍", `decoded content mismatch: ${JSON.stringify(text)}`); return "UTF-8 Base64 round-trip verified"; } },
  { slug: "html-encoder", typeText: "<b>Tom & 'Jo'</b>", clicks: [/^Encode HTML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "html-encoded.txt", `unexpected download name: ${name}`); assert(text === "&lt;b&gt;Tom &amp; &#39;Jo&#39;&lt;/b&gt;", `encoded content mismatch: ${text}`); return "HTML special characters escaped"; } },
  { slug: "html-decoder", typeText: "&lt;b&gt;Tom &amp; Jo&lt;/b&gt; &copy; &#x1F389;", clicks: [/^Decode HTML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "html-decoded.txt", `unexpected download name: ${name}`); assert(text === "<b>Tom & Jo</b> © 🎉", `decoded content mismatch: ${text}`); return "named and hex entities decoded without rendering"; } },
  { slug: "unicode-escape", typeText: "Café 日本語 🎉", clicks: [/^Escape$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unicode-escaped.txt", `unexpected download name: ${name}`); assert(text === "Caf\\u00e9 \\u65e5\\u672c\\u8a9e \\u{1f389}", `escaped content mismatch: ${text}`); return "accented, CJK, and emoji escapes verified"; } },
  { slug: "unicode-unescape", typeText: "Caf\\u00e9 \\u65e5\\u672c\\u8a9e \\u{1f389}", clicks: [/^Unescape$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unicode-decoded.txt", `unexpected download name: ${name}`); assert(text === "Café 日本語 🎉", `decoded content mismatch: ${text}`); return "accented, CJK, and emoji round-trip verified"; } },
  { slug: "slugify-text", typeText: "Café au lait!\nHello, World!", clicks: [/^Slugify$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "slugs.txt", `unexpected download name: ${name}`); assert(text === "cafe-au-lait\nhello-world", `slug output mismatch: ${JSON.stringify(text)}`); return "diacritics, punctuation, and multiple lines verified"; } },
  { slug: "text-reverser", typeText: "A🌍B", clicks: [/^Reverse characters$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "reversed-text.txt", `unexpected download name: ${name}`); assert(text === "B🌍A", `reversed output mismatch: ${text}`); return "character reversal preserves Unicode code points"; } },
  { slug: "line-sorter", typeText: "beta\nAlpha\nalpha", clicks: [/^Apply sorting$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sorted-lines.txt", `unexpected download name: ${name}`); assert(text === "alpha\nAlpha\nbeta", `sorted output mismatch: ${JSON.stringify(text)}`); return "alphabetical sort preserves all lines"; } },
  { slug: "word-counter", typeText: "Hello world.\n\nSecond paragraph!", clicks: [/^Count text$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "word-count.txt", `unexpected download name: ${name}`); assert(text === "Words: 4\nCharacters: 31\nCharacters (no spaces): 27\nSentences: 2\nParagraphs: 2\nReading time: 1 sec\nSpeaking time: 2 sec", `count report mismatch: ${JSON.stringify(text)}`); return "word, character, sentence, paragraph, and duration counts verified"; } },
  { slug: "case-converter", typeText: "hello 🌍", clicks: [/^Convert to UPPERCASE$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "converted-text.txt", `unexpected download name: ${name}`); assert(text === "HELLO 🌍", `uppercase output mismatch: ${JSON.stringify(text)}`); return "uppercase conversion preserves emoji"; } },
  { slug: "remove-duplicate-lines", typeText: "alpha\n beta \n\nalpha\nbeta\n", clicks: [/^Remove duplicates$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unique-lines.txt", `unexpected download name: ${name}`); assert(text === "alpha\n beta \n\n", `unique-line output mismatch: ${JSON.stringify(text)}`); return "first matching line and blank lines preserved"; } },
  { slug: "sentence-counter", typeText: "Hello world. This is a test!", clicks: [/^Count sentences$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sentence-count.txt", `unexpected download name: ${name}`); assert(text === "Sentences: 2\nAverage words per sentence: 3.0\nLongest sentence: 4 words\nShortest sentence: 2 words", `sentence report mismatch: ${JSON.stringify(text)}`); return "sentence count and sentence-length statistics verified"; } },
  { slug: "text-sorter", typeText: "10\n2\n1", steps: async (page) => { await page.getByRole("button", { name: "Numeric", exact: true }).click(); }, clicks: [/^Sort Numeric$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sorted-text.txt", `unexpected download name: ${name}`); assert(text === "1\n2\n10", `numeric sorting mismatch: ${JSON.stringify(text)}`); return "numeric text sorting verified"; } },
  { slug: "remove-extra-spaces", typeText: "  hello\t\tworld  \n\n\n\n  next   ", clicks: [/^Clean text$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "cleaned-text.txt", `unexpected download name: ${name}`); assert(text === "hello world\n\nnext", `cleaned text mismatch: ${JSON.stringify(text)}`); return "whitespace cleanup and line-spacing limits verified"; } },
  { slug: "remove-duplicate-words", typeText: "Alpha beta ALPHA beta", clicks: [/^Remove duplicates$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unique-words.txt", `unexpected download name: ${name}`); assert(text === "Alpha beta\n\n--- Removed 2 duplicate words ---", `unique-word output mismatch: ${JSON.stringify(text)}`); return "case-insensitive duplicate words removed"; } },
  { slug: "text-repeater", typeText: "Hi", clicks: [/^Repeat text$/i],
    steps: async (page) => { await page.getByLabel("Repeat count").fill("3"); await page.getByLabel("Separator").click(); await page.getByRole("option", { name: "Comma" }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "repeated-text.txt", `unexpected download name: ${name}`); assert(text === "Hi, Hi, Hi", `repeated text mismatch: ${JSON.stringify(text)}`); return "repeat count and comma separator verified"; } },
  { slug: "text-to-list", typeText: "alpha\nbeta", clicks: [/^Create Numbered list$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "text-list.txt", `unexpected download name: ${name}`); assert(text === "1. alpha\n2. beta", `numbered list mismatch: ${JSON.stringify(text)}`); return "numbered lines verified"; } },
  { slug: "list-to-text", typeText: "- alpha\n1. beta\n• gamma", clicks: [/^Convert to plain text$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "plain-text.txt", `unexpected download name: ${name}`); assert(text === "alpha\nbeta\ngamma", `plain list output mismatch: ${JSON.stringify(text)}`); return "bullets and numbering removed"; } },
  { slug: "json-flatten", typeText: '{"user":{"name":"Ana","tags":["a"]},"n":1,"id":{"big":12345678901234567890}}', clicks: [/^Flatten JSON$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "flattened.json", `unexpected download name: ${name}`); assert(text.replace(/\s+/g, "") === '{"user.name":"Ana","user.tags":["a"],"n":1,"id.big":12345678901234567890}', `flatten mismatch: ${text}`); return "nested keys flattened, array kept as a value"; } },
  { slug: "json-key-extractor", typeText: '{"name":"Ana","address":{"city":"Lyon"}}', clicks: [/^Extract keys$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "json-keys.txt", `unexpected download name: ${name}`); assert(text === "name\naddress\naddress.city", `key list mismatch: ${JSON.stringify(text)}`); return "top-level and nested key paths verified"; } },
  { slug: "json-to-query-string", typeText: '{"q":"café & tea","user":{"name":"Ana"}}', clicks: [/^Convert to query string$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "query-string.txt", `unexpected download name: ${name}`); assert(text === "?q=caf%C3%A9+%26+tea&user%5Bname%5D=Ana", `query mismatch: ${text}`); return "percent-encoding and nested bracket keys verified"; } },
  { slug: "yaml-to-json", typeText: "name: Ana\naddress:\n  city: Lyon\ntags:\n  - a\n  - b\nid: 12345678901234567890", clicks: [/^Convert to JSON$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "converted.json", `unexpected download name: ${name}`); assert(text.replace(/\s+/g, "") === '{"name":"Ana","address":{"city":"Lyon"},"tags":["a","b"],"id":12345678901234567890}', `yaml conversion mismatch: ${text}`); return "nested map and list converted, 20-digit number kept"; } },
  { slug: "yaml-validator", typeText: "name: Ana\nage: 30", clicks: [/^Validate YAML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "yaml-validation.txt", `unexpected download name: ${name}`); assert(text.startsWith("✅ Valid YAML") && text.includes('"age": 30'), `validation report mismatch: ${text}`); return "valid document reported with parsed form"; } },
  { slug: "xml-minifier", typeText: "<root>\n  <item>Two  words</item>\n  <!-- note -->\n</root>", clicks: [/^Minify XML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "minified.xml", `unexpected download name: ${name}`); assert(text === "<root><item>Two  words</item><!-- note --></root>", `minify mismatch: ${text}`); return "inter-tag whitespace removed, text and comment kept"; } },
  { slug: "csv-to-xml", typeText: 'name,note\n"Smith, Ana",a<b & c', clicks: [/^Convert to XML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "records.xml", `unexpected download name: ${name}`); assert(text === '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n  <record>\n    <name>Smith, Ana</name>\n    <note>a&lt;b &amp; c</note>\n  </record>\n</records>', `output mismatch: ${JSON.stringify(text)}`); return "quoted comma kept in one cell, values escaped"; } },
  { slug: "csv-formatter", typeText: 'name,age\n"Smith, Ana",30\nBob,5\nBob,5', clicks: [/^Format CSV$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted-csv.txt", `unexpected download name: ${name}`); assert(text === 'name       | age\nSmith, Ana | 30\nBob        | 5\nBob        | 5', `output mismatch: ${JSON.stringify(text)}`); return "columns aligned without splitting a quoted comma"; } },
  { slug: "tsv-converter", typeText: 'name,age\n"Smith, Ana",30\nBob,5\nBob,5', clicks: [/^Convert$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "converted.txt", `unexpected download name: ${name}`); assert(text === 'name\tage\nSmith, Ana\t30\nBob\t5\nBob\t5', `output mismatch: ${JSON.stringify(text)}`); return "CSV to TSV keeps the quoted cell whole"; } },
  { slug: "csv-duplicate-remover", typeText: 'name,age\n"Smith, Ana",30\nBob,5\nBob,5', clicks: [/^Remove duplicates$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "deduplicated.csv", `unexpected download name: ${name}`); assert(text === 'name,age\n"Smith, Ana",30\nBob,5', `output mismatch: ${JSON.stringify(text)}`); return "repeated row removed, quoting preserved"; } },
  { slug: "xml-formatter", typeText: "<root><item><name>Two  words</name></item><!-- note --></root>", clicks: [/^Format XML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.xml", `unexpected download name: ${name}`); assert(text === "<root>\n  <item>\n    <name>Two  words</name>\n  </item>\n  <!-- note -->\n</root>", `xml-formatter output mismatch: ${JSON.stringify(text)}`); return "nested tags indented, text and comment kept"; } },
  { slug: "xml-to-json", typeText: "<root id=\"1\"><tag>a</tag><tag>b</tag><p>Hi <b>x</b> there &amp; <![CDATA[<raw>]]></p></root>", clicks: [/^Convert to JSON$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "converted.json", `unexpected download name: ${name}`); assert(JSON.stringify(JSON.parse(text)) === "{\"root\":{\"@attributes\":{\"id\":\"1\"},\"tag\":[\"a\",\"b\"],\"p\":{\"b\":\"x\",\"#text\":[\"Hi\",\"there & <raw>\"]}}}", `xml-to-json output mismatch: ${JSON.stringify(text)}`); return "attributes, repeated tags, mixed text and CDATA verified"; } },
  { slug: "env-to-json", typeText: "# header\nAPI_URL=https://x.test/a#frag # prod\nPASS=pa#ss\nNAME=\"Ana # Maria\"", clicks: [/^Convert to JSON$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "env.json", `unexpected download name: ${name}`); assert(JSON.stringify(JSON.parse(text)) === "{\"API_URL\":\"https://x.test/a#frag\",\"PASS\":\"pa#ss\",\"NAME\":\"Ana # Maria\"}", `env-to-json output mismatch: ${JSON.stringify(text)}`); return "comments dropped, # inside values kept"; } },
  { slug: "css-minifier", typeText: "a , b {\n  content: \"x  /* y */\" ;\n  background: url( http://x.test/a.png ) ;\n}\nul :hover { width: calc(1px + 2px) }", clicks: [/^Minify CSS$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "minified.css", `unexpected download name: ${name}`); assert(text === "a,b{content:\"x  /* y */\";background:url(http://x.test/a.png)}ul :hover{width:calc(1px + 2px)}", `css-minifier output mismatch: ${JSON.stringify(text)}`); return "string, url and meaningful spaces kept"; } },
  { slug: "sql-minifier", typeText: "SELECT a ,  'x  -- y' -- note\nFROM t /* all */ WHERE ( a = 1 ) ;", clicks: [/^Minify SQL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "minified.sql", `unexpected download name: ${name}`); assert(text === "SELECT a,'x  -- y' FROM t WHERE (a = 1);", `sql-minifier output mismatch: ${JSON.stringify(text)}`); return "comments removed, quoted text kept"; } },
  { slug: "css-beautifier", typeText: "a::after{content:\"; } {\";background:url(data:image/png;base64,AA==)}", clicks: [/^Format CSS$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.css", `unexpected download name: ${name}`); assert(text === "a::after {\n  content:\"; } {\";\n  background:url(data:image/png;base64,AA==)\n}", `css-beautifier output mismatch: ${JSON.stringify(text)}`); return "string and data url kept whole"; } },
  { slug: "html-minifier", typeText: "<div>\n  <p>Hello   <b>big</b>  <i>world</i></p>\n  <!-- note -->\n  <pre>  a\n   b </pre>\n</div>", clicks: [/^Minify HTML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "minified.html", `unexpected download name: ${name}`); assert(text === "<div><p>Hello <b>big</b> <i>world</i></p><pre>  a\n   b </pre></div>", `html-minifier output mismatch: ${JSON.stringify(text)}`); return "inline space and pre block kept"; } },
  { slug: "html-beautifier", typeText: "<div><p>Hello <b>big</b> <i>world</i></p><pre>  a\n   b </pre></div>", clicks: [/^Format HTML$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.html", `unexpected download name: ${name}`); assert(text === "<div>\n  <p>Hello <b>big</b> <i>world</i></p>\n  <pre>  a\n   b </pre>\n</div>", `html-beautifier output mismatch: ${JSON.stringify(text)}`); return "block tags indented, inline text and pre kept"; } },
  { slug: "js-minifier", typeText: "function f(a) {\n  // note\n  const u = \"http://x.test//a  b\";\n  return a\n    + u\n}", clicks: [/^Minify JavaScript$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "minified.js", `unexpected download name: ${name}`); assert(text === "function f(a){const u=\"http://x.test//a  b\";return a+u}", `js-minifier output mismatch: ${JSON.stringify(text)}`); return "comment removed, url string kept"; } },
  { slug: "js-beautifier", typeText: "function f(a){const u=\"a;b,{c}\";return a+u}", clicks: [/^Format JavaScript$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.js", `unexpected download name: ${name}`); assert(text === "function f(a) {\n  const u = \"a;b,{c}\";\n  return a + u;\n}", `js-beautifier output mismatch: ${JSON.stringify(text)}`); return "indented, string kept whole"; } },
  { slug: "js-obfuscator", typeText: "\"use strict\";\nfunction f(){ return \"secret\" }", clicks: [/^Obfuscate$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "obfuscated.js", `unexpected download name: ${name}`); assert(text.startsWith('"use strict";') && !text.includes("secret") && text.includes("\\x73\\x65"), `js-obfuscator output mismatch: ${JSON.stringify(text)}`); return "string hidden, directive kept"; } },
  { slug: "js-deobfuscator", typeText: "var a=\"\\x48\\x69; {x}\";", clicks: [/^Deobfuscate$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "deobfuscated.js", `unexpected download name: ${name}`); assert(text === "var a = \"Hi; {x}\";", `js-deobfuscator output mismatch: ${JSON.stringify(text)}`); return "escape codes decoded"; } },
  { slug: "sql-formatter", typeText: "select a, 'x  from, and' as s from t where a = 1 and b = 2", clicks: [/^Format SQL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.sql", `unexpected download name: ${name}`); assert(text === "SELECT a,\n  'x  from, and' AS s\nFROM t\nWHERE a = 1\n  AND b = 2", `sql-formatter output mismatch: ${JSON.stringify(text)}`); return "clauses laid out, quoted text kept"; } },
  { slug: "graphql-formatter", typeText: "query { user(name: \"a  b {x}\") { id name } }", clicks: [/^Format GraphQL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.graphql", `unexpected download name: ${name}`); assert(text === "query {\n  user(name: \"a  b {x}\") {\n    id\n    name\n  }\n}", `graphql-formatter output mismatch: ${JSON.stringify(text)}`); return "selection indented, string kept"; } },
  { slug: "env-file-formatter", typeText: "  db_url = postgres://h/db   # main\nNAME='a  # b'", clicks: [/^Format \.env$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.env", `unexpected download name: ${name}`); assert(text === "db_url=postgres://h/db # main\nNAME='a  # b'", `env-file-formatter output mismatch: ${JSON.stringify(text)}`); return "spacing tidied, values and comment kept"; } },
  { slug: "curl-to-fetch", typeText: "curl -X POST 'https://x.test/api' -H 'Content-Type: application/json' --data-raw '{\"t\": \"two   spaces\"}'", clicks: [/^Convert to fetch$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "fetch.js", `unexpected download name: ${name}`); assert(text.includes('fetch("https://x.test/api", {') && text.includes(JSON.stringify('{"t": "two   spaces"}')) && text.includes('method: "POST"'), `curl-to-fetch output mismatch: ${JSON.stringify(text)}`); return "url, method and exact body carried over"; } },
  { slug: "base58-encoder", typeText: "Hello World!", clicks: [/^Encode to Base58$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "base58.txt", `unexpected download name: ${name}`); assert(text === "2NEpo7TZRRrLZSi2U", `base58-encoder output mismatch: ${JSON.stringify(text)}`); return "known Base58 answer"; } },
  { slug: "base58-decoder", typeText: "2NEpo7TZRRrLZSi2U", clicks: [/^Decode Base58$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "decoded.txt", `unexpected download name: ${name}`); assert(text === "Hello World!", `base58-decoder output mismatch: ${JSON.stringify(text)}`); return "known Base58 answer decoded"; } },
  { slug: "hex-text-converter", typeText: "c3a9", clicks: [/^Hex to text$/i, /^Convert to text$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "hex-result.txt", `unexpected download name: ${name}`); assert(text === "é", `hex-text-converter output mismatch: ${JSON.stringify(text)}`); return "chosen direction decoded UTF-8"; } },
  { slug: "binary-text-converter", typeText: "1010", clicks: [/^Convert to binary$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "binary-result.txt", `unexpected download name: ${name}`); assert(text === "00110001 00110000 00110001 00110000", `binary-text-converter output mismatch: ${JSON.stringify(text)}`); return "binary-looking text encoded, not guessed"; } },
  { slug: "text-to-morse", typeText: "Hello World", clicks: [/^Convert to Morse$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "morse.txt", `unexpected download name: ${name}`); assert(text === ".... . .-.. .-.. --- / .-- --- .-. .-.. -..", `text-to-morse output mismatch: ${JSON.stringify(text)}`); return "letters and word gap verified"; } },
  { slug: "morse-to-text", typeText: "... --- ... / ... --- ...", clicks: [/^Decode Morse$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "decoded-morse.txt", `unexpected download name: ${name}`); assert(text === "SOS SOS", `morse-to-text output mismatch: ${JSON.stringify(text)}`); return "decoded with word gap"; } },
  { slug: "caesar-cipher", typeText: "Hello, World! 123", clicks: [/^Apply ROT13$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "caesar-cipher.txt", `unexpected download name: ${name}`); assert(text === "Uryyb, Jbeyq! 123", `caesar-cipher output mismatch: ${JSON.stringify(text)}`); return "ROT13 applied to letters only"; } },
  { slug: "reverse-words", typeText: "one  two three", clicks: [/^Reverse words$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "reversed-words.txt", `unexpected download name: ${name}`); assert(text === "three  two one", `reverse-words output mismatch: ${JSON.stringify(text)}`); return "words reversed, spacing kept"; } },
  { slug: "jwt-expiry-checker", typeText: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjEwMDAwMDAwMDB9.sig", clicks: [/^Check expiry$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "jwt-expiry.txt", `unexpected download name: ${name}`); assert(text.startsWith("Status: Expired (") && text.includes("Expires: 2001-09-09T01:46:40.000Z") && text.includes("not verified"), `jwt-expiry-checker output mismatch: ${JSON.stringify(text)}`); return "expired date read, signature disclaimer present"; } },
  { slug: "csv-row-counter", typeText: 'name,age\n"Smith, Ana",30\nBob,5\nBob,5', clicks: [/^Count rows$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "csv-count.txt", `unexpected download name: ${name}`); assert(text === 'Total rows: 4\nHeader row: 1\nData rows: 3\nColumns: 2\nData cells: 6\nRows with a different column count: 0\n\nColumn headers:\n  1. name\n  2. age', `output mismatch: ${JSON.stringify(text)}`); return "row, column and cell counts verified"; } },
  { slug: "csv-column-sorter", typeText: 'name,age\n"Smith, Ana",30\nBob,5\nBob,5', clicks: [/^Sort rows$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sorted.csv", `unexpected download name: ${name}`); assert(text === 'name,age\nBob,5\nBob,5\n"Smith, Ana",30', `output mismatch: ${JSON.stringify(text)}`); return "alphabetical sort by first column, header first"; } },
  { slug: "csv-column-filter", typeText: 'name,age,city\n"Smith, Ana",30,Lyon\nBob,5,Rome', clicks: [/^Keep columns$/i], steps: async (page) => { await page.getByLabel("Columns to keep").fill("city,1"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "filtered.csv", `unexpected download name: ${name}`); assert(text === 'city,name\nLyon,"Smith, Ana"\nRome,Bob', `output mismatch: ${JSON.stringify(text)}`); return "chosen columns kept in the listed order"; } },
  { slug: "character-counter", typeText: "Hello world.\n\nSecond paragraph!", clicks: [/^Count text$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "character-count.txt", `unexpected download name: ${name}`); assert(text === "Characters: 31\nCharacters (no spaces): 27\nWords: 4\nSentences: 2\nLines: 3\nParagraphs: 2\nReading time: ~1 sec", `character count mismatch: ${JSON.stringify(text)}`); return "character, word, line, paragraph, sentence, and reading counts verified"; } },
  { slug: "jwt-decoder", typeText: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI0MiIsImV4cCI6MTAwMH0.c2ln", clicks: [/^Decode JWT$/i],
    check: async (b, name) => { const out = JSON.parse(b.toString("utf8")); assert(name === "decoded-jwt.json", `unexpected download name: ${name}`); assert(out.header.alg === "HS256" && out.payload.sub === "42", "decoded claims mismatch"); assert(out.timing.status === "Expired" && out.signature === "present, not verified", `timing/signature mismatch: ${JSON.stringify(out.timing)}`); return "header, payload, expiry and not-verified signature status verified"; } },
  { slug: "query-string-parser", typeText: "https://example.com/p?q=hello+world&tags=a&tags=b&city=M%C3%BCnchen#top", clicks: [/^Parse query string$/i],
    check: async (b, name) => { const out = JSON.parse(b.toString("utf8")); assert(name === "query-parameters.json", `unexpected download name: ${name}`); assert(JSON.stringify(out) === JSON.stringify({ q: "hello world", tags: ["a", "b"], city: "München" }), `parsed mismatch: ${JSON.stringify(out)}`); return "decoded values, repeated keys and fragment removal verified"; } },
  { slug: "query-string-builder", typeText: '{"page": 2, "tags": ["a", "b"], "q": "hello world & more", "city": "München"}', clicks: [/^Build query string$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "query-string.txt", `unexpected download name: ${name}`); assert(text === "?page=2&tags=a&tags=b&q=hello+world+%26+more&city=M%C3%BCnchen", `built mismatch: ${text}`); return "encoded values and repeated list keys verified"; } },
  { slug: "checksum-validator", typeText: "abc", clicks: [/^Compute checksums$/i], steps: async (page) => { await page.getByLabel("Expected checksum (optional)").fill("BA7816BF 8F01CFEA 414140DE 5DAE2223 B00361A3 96177A9C B410FF61 F20015AD"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "checksums.txt", `unexpected download name: ${name}`); assert(text.startsWith("Result: MATCH (SHA-256)") && text.includes("MD5: 900150983cd24fb0d6963f7d28e17f72") && text.includes("SHA-1: a9993e364706816aba3e25717850c26c9cd0d89d"), `checksum output mismatch: ${JSON.stringify(text)}`); return "MD5, SHA-1, SHA-256 known answers and match verdict verified"; } },
  { slug: "random-string-generator", clicks: [/^Generate 5 strings$/i, /^Download result$/i],
    check: async (b, name) => { const list = b.toString("utf8").split("\n"); assert(name === "random-strings.txt", `unexpected download name: ${name}`); assert(list.length === 5 && list.every((s) => /^[A-Za-z0-9]{32}$/.test(s)) && new Set(list).size === 5, `unexpected strings: ${JSON.stringify(list)}`); return "5 distinct 32-character alphanumeric strings"; } },
  { slug: "random-number-generator", clicks: [/^Generate 5 numbers$/i, /^Download result$/i],
    check: async (b, name) => { const list = b.toString("utf8").split("\n").map(Number); assert(name === "random-numbers.txt", `unexpected download name: ${name}`); assert(list.length === 5 && list.every((n) => Number.isInteger(n) && n >= 1 && n <= 100), `unexpected numbers: ${JSON.stringify(list)}`); return "5 whole numbers from 1 to 100"; } },
  { slug: "salt-generator", clicks: [/^Generate salt$/i, /^Download result$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "salt.txt", `unexpected download name: ${name}`); const m = text.match(/^Length: 16 bytes\n\nHex:\n([0-9a-f]{32})\n\nBase64:\n([A-Za-z0-9+/]{22}==)$/); assert(m && Buffer.from(m[2], "base64").toString("hex") === m[1], `salt output mismatch: ${JSON.stringify(text)}`); return "16-byte salt, hex and Base64 are the same bytes"; } },
  { slug: "secure-token-generator", clicks: [/^Generate token$/i, /^Download result$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "tokens.txt", `unexpected download name: ${name}`); assert(/^[0-9a-f]{64}$/.test(text), `token output mismatch: ${JSON.stringify(text)}`); return "one 32-byte hex token"; } },
  { slug: "random-password-list", clicks: [/^Generate 10 passwords$/i, /^Download result$/i],
    check: async (b, name) => { const list = b.toString("utf8").split("\n"); assert(name === "password-list.txt", `unexpected download name: ${name}`); assert(list.length === 10 && new Set(list).size === 10 && list.every((p) => p.length === 16 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)), `password list mismatch`); return "10 distinct 16-character passwords with all four character types"; } },
  { slug: "password-strength-analyzer", typeText: "P@ssw0rd!", clicks: [/^Analyze password$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "password-strength.txt", `unexpected download name: ${name}`); assert(text.startsWith("Strength: Very weak\n") && text.includes("most common passwords") && !text.includes("P@ssw0rd"), `strength output mismatch: ${JSON.stringify(text)}`); return "disguised common password rated very weak; report does not contain the password"; } },
  { slug: "uuid-validator", typeText: "017F22E2-79B0-7CC3-98C4-DC0C0C07398F", clicks: [/^Check UUID$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "uuid-check.txt", `unexpected download name: ${name}`); assert(text === "Valid UUID\nCanonical form: 017f22e2-79b0-7cc3-98c4-dc0c0c07398f\nVariant: RFC 9562 (standard)\nVersion: 7 (Unix time-ordered)\nTime inside the UUID: 2022-02-22T19:22:22.000Z", `uuid output mismatch: ${JSON.stringify(text)}`); return "version 7, variant and embedded time verified"; } },
  { slug: "palindrome-checker", typeText: "А роза упала на лапу Азора", clicks: [/^Check palindrome$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "palindrome-check.txt", `unexpected download name: ${name}`); assert(text === "Palindrome: yes\nCompared text: арозаупаланалапуазора\nReversed: арозаупаланалапуазора", `palindrome output mismatch: ${JSON.stringify(text)}`); return "non-English palindrome recognised"; } },
  { slug: "remove-punctuation", typeText: "Café, «Привет»! Don't stop.", clicks: [/^Remove punctuation$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "no-punctuation.txt", `unexpected download name: ${name}`); assert(text === "Café Привет Don't stop", `remove-punctuation output mismatch: ${JSON.stringify(text)}`); return "punctuation removed, non-English letters kept"; } },
  { slug: "text-prefix-suffix", typeText: "one\ntwo", clicks: [/^Add to every line$/i], steps: async (page) => { await page.getByLabel("Prefix (start of line)", { exact: true }).fill("> "); await page.getByLabel("Suffix (end of line)", { exact: true }).fill("!"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "prefixed-lines.txt", `unexpected download name: ${name}`); assert(text === "> one!\n> two!", `text-prefix-suffix output mismatch: ${JSON.stringify(text)}`); return "typed prefix and suffix added to each line"; } },
  { slug: "text-wrap", typeText: "aaa bbb ccc ddd eee\n\nshort", clicks: [/^Wrap text$/i], steps: async (page) => { await page.getByLabel("Line width in characters (10 to 500)", { exact: true }).fill("10"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "wrapped-text.txt", `unexpected download name: ${name}`); assert(text === "aaa bbb\nccc ddd\neee\n\nshort", `text-wrap output mismatch: ${JSON.stringify(text)}`); return "wrapped at the typed width, paragraph break kept"; } },
  { slug: "text-to-slug", typeText: "Café au lait!\nStraße_Nord", clicks: [/^Generate slug$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "slugs.txt", `unexpected download name: ${name}`); assert(text === "cafe-au-lait\nstrasse-nord", `text-to-slug output mismatch: ${JSON.stringify(text)}`); return "accents turned into plain letters"; } },
  { slug: "text-column-formatter", typeText: 'Name,City\n"Smith, Ana",NYC', clicks: [/^Format columns$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "columns.txt", `unexpected download name: ${name}`); assert(text === "Name        City\nSmith, Ana  NYC", `text-column-formatter output mismatch: ${JSON.stringify(text)}`); return "quoted comma kept in one column"; } },
  { slug: "title-case-converter", typeText: "the new iPhone and the art of war", clicks: [/^Convert to title case$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "title-case.txt", `unexpected download name: ${name}`); assert(text === "The New iPhone and the Art of War", `title-case-converter output mismatch: ${JSON.stringify(text)}`); return "joining words lower case, iPhone kept"; } },
  { slug: "text-statistics", typeText: "Élan, Привет! 🎉 12", clicks: [/^Create statistics report$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "text-statistics.txt", `unexpected download name: ${name}`); assert(text.startsWith("Characters: 18\nCharacters (no spaces): 15\nWords: 3\n") && text.includes("Uppercase letters: 2\nLowercase letters: 8\nDigits: 2\nPunctuation marks: 2\n") && text.endsWith("Longest word: Привет"), `text-statistics output mismatch: ${JSON.stringify(text)}`); return "non-English letters and capitals counted, emoji is one character"; } },
  { slug: "word-frequency-analyzer", typeText: "constructor constructor Привет a", clicks: [/^Count words$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "word-frequency.csv", `unexpected download name: ${name}`); assert(text === "Word,Count,Share\nconstructor,2,50.00%\nпривет,1,25.00%\na,1,25.00%", `word-frequency output mismatch: ${JSON.stringify(text)}`); return "counts verified, including a word named like a built-in"; } },
  { slug: "keyword-extractor", typeText: "the cat and the dog and the résumé résumé cat cat", clicks: [/^Extract keywords$/i], steps: async (page) => { await page.getByLabel("Number of keywords (1 to 100)", { exact: true }).fill("2"); await page.getByLabel("Shortest word in letters (1 to 20)", { exact: true }).fill("3"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "keywords.txt", `unexpected download name: ${name}`); assert(text === "cat: 3\nrésumé: 2", `keyword-extractor output mismatch: ${JSON.stringify(text)}`); return "typed count and length used, accented word kept"; } },
  { slug: "reading-time-calculator", typeText: Array.from({ length: 300 }, () => "word").join(" "), clicks: [/^Create time report$/i], steps: async (page) => { await page.getByLabel("Reading speed in words per minute (50 to 1000)", { exact: true }).fill("150"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "reading-time.txt", `unexpected download name: ${name}`); assert(text === "Words: 300\nReading time: 2 min (at 150 words per minute)\nSpeaking time: 2 min 18 sec (at 130 words per minute)", `reading-time output mismatch: ${JSON.stringify(text)}`); return "time worked out from the typed speed"; } },
  { slug: "syllable-counter", typeText: "An old silent pond\nПривет water", clicks: [/^Count syllables per line$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "syllables.txt", `unexpected download name: ${name}`); assert(text === "Syllables (English estimate): 7\nWords: 6\nAverage per counted word: 1.40\nWords not counted (no letters a to z): 1\n\nLine 1: 5 | An (1) old (1) silent (2) pond (1)\nLine 2: 2 | Привет (not counted) water (2)", `syllable-counter output mismatch: ${JSON.stringify(text)}`); return "per-line counts, non-English word not counted"; } },
  { slug: "sentence-complexity", typeText: "The cat sat on the mat. The dog ran.", clicks: [/^Analyze sentences$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sentence-complexity.txt", `unexpected download name: ${name}`); assert(text.startsWith("Sentences: 2\nWords: 9\nAverage words per sentence: 4.5\nFlesch Reading Ease: 118 (Very easy)\nFlesch-Kincaid Grade Level: 0.0\n") && text.endsWith("Longest sentences:\n1. 6 words: The cat sat on the mat\n2. 3 words: The dog ran"), `sentence-complexity output mismatch: ${JSON.stringify(text)}`); return "sentence counts and Flesch score verified"; } },
  { slug: "keyword-density-analyzer", typeText: "The cat and the dog. The cat! Привет привет", clicks: [/^Analyze keyword density$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "keyword-density.txt", `unexpected download name: ${name}`); assert(text === "Total words: 9\n\nTop keywords:\ncat: 2 (22.2%)\nпривет: 2 (22.2%)\ndog: 1 (11.1%)", `keyword-density output mismatch: ${JSON.stringify(text)}`); return "density is count over all words, non-English word counted"; } },
  { slug: "text-similarity-checker", clicks: [/^Compare texts$/i], steps: async (page) => { await page.getByLabel("First text", { exact: true }).fill("the cat sat"); await page.getByLabel("Second text", { exact: true }).fill("the cat ran"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "text-similarity.txt", `unexpected download name: ${name}`); assert(text.startsWith("Shared words (Jaccard): 50.0%\nWord frequency (cosine): 66.7%\nCharacter edits (Levenshtein): 81.8% | 2 edits\n"), `text-similarity output mismatch: ${JSON.stringify(text)}`); return "three scores verified against hand-worked values"; } },
  { slug: "text-encoding-detector", typeText: "café Привет", clicks: [/^Analyze encoding$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "encoding-report.txt", `unexpected download name: ${name}`); assert(text.startsWith("Visible characters: 11\nCode points: 11\nSize in UTF-8: 18 bytes\nSize in UTF-16: 22 bytes\nOnly ASCII characters: No\nFits Latin-1: No\n") && text.includes("Writing systems found: Latin, Cyrillic") && text.includes("Warning signs: none found"), `encoding report mismatch: ${JSON.stringify(text)}`); return "sizes, writing systems and no false warning"; } },
  { slug: "unicode-inspector", typeText: "é👋", clicks: [/^Inspect code points$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "code-points.txt", `unexpected download name: ${name}`); assert(text === "Code points: 2\nSize in UTF-8: 6 bytes\n\n#\tCharacter\tCode point\tDecimal\tUTF-8 bytes\tType\n1\té\tU+00E9\t233\tC3 A9\tLetter, small\n2\t👋\tU+1F44B\t128075\tF0 9F 91 8B\tSymbol", `unicode-inspector output mismatch: ${JSON.stringify(text)}`); return "code points and UTF-8 bytes verified"; } },
  { slug: "url-parser", typeText: "https://example.com/a/b?x=1&x=2&q=caf%C3%A9#top", clicks: [/^Parse URL$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "url-parts.txt", `unexpected download name: ${name}`); assert(text === "Scheme: https\nHost: example.com\nPort: 443 (default for https)\nPath: /a/b\nQuery: ?x=1&x=2&q=caf%C3%A9\nFragment: #top\nOrigin: https://example.com\n\nQuery parameters (3):\n1. x = 1\n2. x = 2\n3. q = café", `url-parser output mismatch: ${JSON.stringify(text)}`); return "parts verified, repeated parameter kept"; } },
  { slug: "http-header-parser", typeText: "HTTP/1.1 200 OK\nContent-Type: text/html\nSet-Cookie: a=1\nSet-Cookie: b=2\nbroken line", clicks: [/^Parse headers$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "http-headers.txt", `unexpected download name: ${name}`); assert(text === "Start line: HTTP/1.1 200 OK\n\nHeaders (3):\nContent-Type: text/html\nSet-Cookie: a=1\nSet-Cookie: b=2\n\nLines not understood (1):\nLine 5: broken line", `http-header-parser output mismatch: ${JSON.stringify(text)}`); return "repeated headers kept, bad line reported"; } },
  { slug: "lorem-ipsum-generator", clicks: [/^Generate text$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Words", exact: true }).click(); await page.getByLabel("How many (1 to 2000)", { exact: true }).fill("40"); },
    check: async (b, name) => { const text = b.toString("utf8"); const words = text.match(/[\p{L}]+/gu) ?? []; assert(name === "lorem-ipsum.txt", `unexpected download name: ${name}`); assert(words.length === 40 && text.startsWith("Lorem ipsum dolor sit amet") && text.endsWith("."), `lorem output mismatch: ${words.length} words: ${JSON.stringify(text)}`); return "exactly 40 words, classic opening"; } },
  { slug: "log-file-formatter", typeText: "2026-12-09 10:00:00 INFO Saved user info\n2026-12-09 10:00:02 ERROR: Could not save\n    at save (app.js:10)", clicks: [/^Format log$/i], steps: async (page) => { await page.getByRole("button", { name: "Errors only", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted-log.txt", `unexpected download name: ${name}`); assert(text === "2  2026-12-09 10:00:02  ERROR  Could not save\n    at save (app.js:10)\n\nEntries: 2 (ERROR 1, INFO 1)\nShown: 1", `log output mismatch: ${JSON.stringify(text)}`); return "level filter used, stack line kept, message exact"; } },
  { slug: "cron-expression-parser", typeText: "0 0 1 1 *", clicks: [/^Parse cron expression$/i], steps: async (page) => { await page.getByLabel("Runs to list (1 to 20)", { exact: true }).fill("2"); },
    check: async (b, name) => { const text = b.toString("utf8"); const y = new Date().getUTCFullYear(); assert(name === "cron-schedule.txt", `unexpected download name: ${name}`); assert(text === `Expression: 0 0 1 1 *\n\nMinute: 00\nHour: 00\nDay of month: 1\nMonth: January\nDay of week: every day\n\nNext 2 runs (UTC):\n${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(Date.UTC(y + 1, 0, 1)).getUTCDay()]} ${y + 1}-01-01 00:00\n${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(Date.UTC(y + 2, 0, 1)).getUTCDay()]} ${y + 2}-01-01 00:00`, `cron output mismatch: ${JSON.stringify(text)}`); return "fields and next two runs verified"; } },
  { slug: "css-unit-converter", typeText: "2rem", clicks: [/^Convert units$/i], steps: async (page) => { await page.getByLabel("Font size in px (for rem and em)", { exact: true }).fill("10"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "css-units.txt", `unexpected download name: ${name}`); assert(text.startsWith("2rem =\n  20px\n  2rem\n  2em\n  15pt\n  1.25pc\n  0.2083in\n  0.5292cm\n  5.2917mm\n  1.0417vw\n  1.8519vh\n\nrem and em use a font size of 10px."), `css unit output mismatch: ${JSON.stringify(text)}`); return "typed font size used"; } },
  { slug: "timestamp-converter", clicks: [/^Convert to date$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Unix timestamp in seconds", { exact: true }).fill("1700000000"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "timestamp.txt", `unexpected download name: ${name}`); assert(text.startsWith("ISO 8601 (UTC): 2023-11-14T22:13:20.000Z\nUTC: Tue, 14 Nov 2023 22:13:20 GMT\nLocal time: ") && text.endsWith("Seconds: 1700000000\nMilliseconds: 1700000000000"), `timestamp output mismatch: ${JSON.stringify(text)}`); return "known timestamp verified"; } },
  { slug: "markdown-to-html", typeText: "# Title\n\nSome **bold** text.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n<script>x()</script>", clicks: [/^Convert to HTML$/i], steps: async (page) => { await page.getByRole("button", { name: "Show as text", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "markdown.html", `unexpected download name: ${name}`); assert(text.startsWith("<h1>Title</h1>\n<p>Some <strong>bold</strong> text.</p>\n<table>") && text.includes("<td>2</td>") && text.includes("&lt;script&gt;x()&lt;/script&gt;") && !text.includes("<script"), `markdown-to-html mismatch: ${JSON.stringify(text)}`); return "heading, bold and table converted; written script shown as text"; } },
  { slug: "html-to-markdown", typeText: '<h1>Title</h1><p>Some <b>bold</b> text and 2 * 3.</p><ul><li>one<ul><li>inner</li></ul></li></ul><script>steal()</script><style>p{}</style>', clicks: [/^Convert to Markdown$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "converted.md", `unexpected download name: ${name}`); assert(text === "# Title\n\nSome **bold** text and 2 \\* 3.\n\n- one\n  - inner", `html-to-markdown mismatch: ${JSON.stringify(text)}`); return "nested list, escaped star, script and style left out"; } },
  { slug: "markdown-preview", typeText: "# Notes\n\nSome **bold** text.\n\n<script>x()</script>", clicks: [/^Build web page$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "markdown-page.html", `unexpected download name: ${name}`); assert(text.startsWith("<!doctype html>") && text.includes("<title>Notes</title>") && text.includes("<h1>Notes</h1>\n<p>Some <strong>bold</strong> text.</p>") && !text.includes("<script") && text.endsWith("</body>\n</html>\n"), `markdown-preview mismatch: ${JSON.stringify(text)}`); return "complete page, title from first heading, script removed"; } },
  { slug: "markdown-table-generator", typeText: 'Name,Note\n"Smith, J",a|b\nBob,ok', clicks: [/^Build table$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "table.md", `unexpected download name: ${name}`); assert(text === "| Name     | Note |\n| -------- | ---- |\n| Smith, J | a\\|b |\n| Bob      | ok   |", `markdown table mismatch: ${JSON.stringify(text)}`); return "quoted comma kept in its cell, pipe escaped"; } },
  { slug: "text-diff-checker", clicks: [/^Compare texts$/i], steps: async (page) => { await page.getByLabel("Original text", { exact: true }).fill("one\ntwo\nthree\n"); await page.getByLabel("Changed text", { exact: true }).fill("zero\none\ntwo\nTHREE\n"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "comparison.diff", `unexpected download name: ${name}`); assert(text === "--- original\n+++ changed\n@@ -1,3 +1,4 @@\n+zero\n one\n two\n-three\n+THREE\n", `diff mismatch: ${JSON.stringify(text)}`); return "unified diff verified line by line"; } },
  { slug: "unix-time-converter", clicks: [/^Convert to date$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Unix timestamp in seconds", { exact: true }).fill("1700000000"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unix-time.txt", `unexpected download name: ${name}`); assert(text.startsWith("ISO 8601 (UTC): 2023-11-14T22:13:20.000Z\n") && text.endsWith("Seconds: 1700000000\nMilliseconds: 1700000000000"), `unix time mismatch: ${JSON.stringify(text)}`); return "known timestamp verified"; } },
  { slug: "http-request-builder", clicks: [/^Build request$/i], steps: async (page) => { await page.getByRole("button", { name: "POST", exact: true }).click(); await page.getByLabel("Address", { exact: true }).fill("https://api.example.com/users"); await page.getByLabel("Headers, one per line (optional)", { exact: true }).fill("Content-Type: application/json"); await page.getByLabel("Body (optional)", { exact: true }).fill('{"name":"Zoë","note":"it\'s"}'); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "http-request.txt", `unexpected download name: ${name}`); assert(text.includes("curl \\\n  -X POST \\\n  'https://api.example.com/users' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{\"name\":\"Zoë\",\"note\":\"it'\\''s\"}'") && text.includes("POST /users HTTP/1.1\nHost: api.example.com\nContent-Type: application/json\nContent-Length: 29\n\n{\"name\":\"Zoë\",\"note\":\"it's\"}") && text.includes('const response = await fetch("https://api.example.com/users", {'), `http request mismatch: ${JSON.stringify(text)}`); return "shell quoting and byte length verified"; } },
  { slug: "file-integrity-checker", files: [TXT], waitAfterUpload: 800, clicks: [/^Compute checksums$/], waitForResult: "MATCH.", steps: async (page) => { await page.getByLabel("Expected checksum (optional)", { exact: true }).fill(createHash("sha256").update(readFileSync(TXT)).digest("hex").toUpperCase()); },
    check: async (b, name) => { const t = b.toString("utf8"); const raw = readFileSync(TXT); assert(name === "checksums.csv", `unexpected download name: ${name}`); for (const [label, algo] of [["SHA-256", "sha256"], ["SHA-512", "sha512"], ["SHA-1", "sha1"], ["MD5", "md5"]]) assert(t.includes(`${label},${createHash(algo).update(raw).digest("hex")}`), `wrong ${label} in ${JSON.stringify(t)}`); assert(t.includes("Result,MATCH (SHA-256)"), `no match verdict in ${JSON.stringify(t)}`); return "four checksums equal Node's, match verdict given"; } },
  { slug: "scientific-calculator", typeText: "sqrt(144) + 2^10 - sin(90)", clicks: [/^Calculate$/i], steps: async (page) => { await page.getByRole("button", { name: "Degrees", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "calculation.txt", `unexpected download name: ${name}`); assert(text === "sqrt(144) + 2^10 - sin(90) = 1035\n\nAngles are in degrees.", `calculator mismatch: ${JSON.stringify(text)}`); return "order of operations, power, root and degrees verified"; } },
  // Generated codes are read back from the saved PNG the way a scanner app reads them.
  { slug: "qr-code-generator", typeText: "https://example.com/?q=Zoë&x=1", clicks: [/^Create QR code$/i, /^Download PNG$/i],
    check: async (b, name) => { const scanned = scanPng(b, new QRCodeReader()); assert(name === "qr-code.png", `unexpected download name: ${name}`); assert(scanned.text === "https://example.com/?q=Zoë&x=1", `QR code scans as ${JSON.stringify(scanned.text)}`); assert(scanned.width === scanned.height && scanned.width <= 512 && scanned.width > 400, `unexpected QR size ${scanned.width}x${scanned.height}`); return `scans back exactly, ${scanned.width}px square`; } },
  { slug: "barcode-generator", clicks: [/^Create barcode$/i, /^Download PNG$/i], steps: async (page) => { await page.getByRole("button", { name: "EAN-13", exact: true }).click(); await page.getByLabel("Text or number", { exact: true }).fill("590123412345"); },
    check: async (b, name) => { const scanned = scanPng(b, new MultiFormatReader(), new Map([[DecodeHintType.POSSIBLE_FORMATS, [ZxFormat.EAN_13, ZxFormat.CODE_128, ZxFormat.UPC_A]]])); assert(name === "barcode.png", `unexpected download name: ${name}`); assert(scanned.format === "EAN_13" && scanned.text === "5901234123457", `barcode scans as ${scanned.format} ${JSON.stringify(scanned.text)}`); return "EAN-13 scans back with its check digit added"; } },
  { slug: "border-radius-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Top right (0 to 1000)", { exact: true }).fill("40"); await page.getByLabel("Bottom left (0 to 1000)", { exact: true }).fill("40"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "border-radius.css", `unexpected download name: ${name}`); assert(text === ".rounded-box {\n  border-radius: 20px 40px;\n}", `border radius mismatch: ${JSON.stringify(text)}`); return "shortest two-value form"; } },
  { slug: "gradient-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Conic", exact: true }).click(); await page.getByLabel("Start angle in degrees (0 to 360)", { exact: true }).fill("45"); await page.getByLabel("Colour 1", { exact: true }).fill("red"); await page.getByRole("button", { name: "Add colour", exact: true }).click(); await page.getByLabel("Colour 3", { exact: true }).fill("hsl(240, 100%, 50%)"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "gradient.css", `unexpected download name: ${name}`); assert(text === ".gradient-box {\n  background: conic-gradient(from 45deg, #ff0000 0%, #764ba2 100%, #0000ff 100%);\n}", `gradient mismatch: ${JSON.stringify(text)}`); return "conic gradient with three read colours"; } },
  { slug: "css-shadow-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Shadow colour", { exact: true }).fill("navy"); await page.getByLabel("Opacity in % (0 to 100)", { exact: true }).fill("50"); await page.getByText("Inner shadow (inset)", { exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "box-shadow.css", `unexpected download name: ${name}`); assert(text === ".shadow-box {\n  box-shadow: inset 4px 4px 10px 0 rgba(0, 0, 128, 0.5);\n}", `shadow mismatch: ${JSON.stringify(text)}`); return "inner shadow with opacity applied"; } },
  { slug: "flexbox-playground", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "column", exact: true }).click(); await page.getByRole("button", { name: "nowrap", exact: true }).click(); await page.getByLabel("Gap in px (0 to 200)", { exact: true }).fill("16"); await page.getByLabel("Item to adjust", { exact: true }).selectOption("1"); await page.getByLabel("Grow (0 to 100)", { exact: true }).fill("1"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "flexbox.css", `unexpected download name: ${name}`); assert(text === ".container {\n  display: flex;\n  flex-direction: column;\n  flex-wrap: nowrap;\n  justify-content: flex-start;\n  align-items: stretch;\n  gap: 16px;\n}\n\n.container > :nth-child(2) {\n  flex-grow: 1;\n}", `flexbox mismatch: ${JSON.stringify(text)}`); return "container plus the one changed item"; } },
  { slug: "css-grid-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Holy grail", exact: true }).click(); await page.getByLabel("Row gap in px (0 to 200)", { exact: true }).fill("8"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "grid.css", `unexpected download name: ${name}`); assert(text.startsWith('.grid {\n  display: grid;\n  grid-template-columns: 1fr 3fr 1fr;\n  grid-template-rows: 80px 1fr 60px;\n  grid-template-areas:\n    "header header header"\n    "nav main aside"\n    "footer footer footer";\n  gap: 8px 12px;\n') && text.endsWith(".footer {\n  grid-area: footer;\n}"), `grid mismatch: ${JSON.stringify(text)}`); return "area map and one rule per area"; } },
  { slug: "bezier-easing-visualizer", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Back in and out", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "easing.css", `unexpected download name: ${name}`); assert(text.startsWith(".element {\n  transition-timing-function: cubic-bezier(0.68, -0.55, 0.27, 1.55);\n}") && text.includes("Overshoots the end") && text.includes(" * 100% of the time: 100% of the change") && text.includes("Starts by moving backwards"), `easing mismatch: ${JSON.stringify(text)}`); return "curve with overshoot note and progress list"; } },
  { slug: "css-filter-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Warm", exact: true }).click(); await page.getByLabel("Blur in px (0 to 50)", { exact: true }).fill("2"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "filter.css", `unexpected download name: ${name}`); assert(text === ".filtered {\n  filter: blur(2px) contrast(110%) saturate(110%) sepia(15%);\n}", `filter mismatch: ${JSON.stringify(text)}`); return "only changed filters, fixed order"; } },
  { slug: "glassmorphism-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Tint colour", { exact: true }).fill("navy"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "glass.css", `unexpected download name: ${name}`); assert(text === ".glass {\n  background: rgba(0, 0, 128, 0.15);\n  -webkit-backdrop-filter: blur(20px) saturate(150%);\n  backdrop-filter: blur(20px) saturate(150%);\n  border: 1px solid rgba(255, 255, 255, 0.2);\n  border-radius: 20px;\n}", `glass mismatch: ${JSON.stringify(text)}`); return "named tint read, prefixed line first"; } },
  { slug: "neumorphism-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Pressed in", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "neumorphism.css", `unexpected download name: ${name}`); assert(text.startsWith("/* Place it on a background of #e0e5ec") && (text.match(/inset /g) ?? []).length === 2 && text.includes("background: #e0e5ec;"), `neumorphism mismatch: ${JSON.stringify(text)}`); return "pressed shape with two inner shadows"; } },
  { slug: "css-scrollbar-styler", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Thumb colour", { exact: true }).fill("red"); },
    check: async (b, name) => { const text = b.toString("utf8"); const [before, inside] = text.split("@supports not selector(::-webkit-scrollbar) {"); assert(name === "scrollbar.css", `unexpected download name: ${name}`); assert(inside && !before.includes("scrollbar-color") && inside.includes("scrollbar-color: #ff0000 #0b1220;") && before.includes(".scrollable::-webkit-scrollbar-thumb {\n  background: #ff0000;"), `scrollbar mismatch: ${JSON.stringify(text)}`); return "standard properties kept inside @supports"; } },
  { slug: "css-clip-path-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Hexagon", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "clip-path.css", `unexpected download name: ${name}`); assert(text === ".clipped {\n  clip-path: polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%);\n}", `clip path mismatch: ${JSON.stringify(text)}`); return "hexagon points"; } },
  { slug: "css-reset-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByText("Short form (no spaces, line breaks or comments)", { exact: true }).click(); await page.getByText("Typography", { exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "reset.css", `unexpected download name: ${name}`); assert(text.startsWith("*,*::before,*::after{box-sizing:border-box}*{margin:0;padding:0}ul,ol{list-style:none}") && !text.includes("\n") && !text.includes("/*") && !text.includes("line-height"), `reset mismatch: ${JSON.stringify(text)}`); return "short form without the unticked section"; } },
  { slug: "nth-child-visualizer", clicks: [/^Generate selector$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Formula", { exact: true }).fill("-n+3"); await page.getByLabel("Sample items (1 to 200)", { exact: true }).fill("6"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "nth-child.css", `unexpected download name: ${name}`); assert(text === "/*\n * Matches the first 3 items.\n * Of 6 items it matches 3: 1, 2, 3\n */\nli:nth-child(-n+3) {\n  /* your styles */\n}", `nth-child mismatch: ${JSON.stringify(text)}`); return "formula described and matched"; } },
  { slug: "css-animation-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Animation", { exact: true }).selectOption("bounce"); await page.getByLabel("Repeats (a number or infinite)", { exact: true }).fill("infinite"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "animation.css", `unexpected download name: ${name}`); assert(text.startsWith("@keyframes bounce {\n  0%, 100% {\n    transform: translateY(0);\n  }\n  50% {\n    transform: translateY(-30px);\n  }\n}\n\n.element {\n  animation: bounce 1s ease infinite both;\n}") && text.includes("prefers-reduced-motion: reduce"), `animation mismatch: ${JSON.stringify(text)}`); return "keyframes, shortest animation line, reduced-motion rule"; } },
  { slug: "css-keyframe-timeline", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Animation name", { exact: true }).fill("slide-box"); await page.getByLabel("Colour", { exact: true }).first().fill("navy"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "keyframes.css", `unexpected download name: ${name}`); assert(text.startsWith("@keyframes slide-box {\n  0% {\n    transform: translate(0, 0) rotate(0) scale(1);\n    opacity: 1;\n    background-color: #000080;\n  }\n  100% {") && text.includes("animation: slide-box 2s ease infinite alternate;"), `keyframes mismatch: ${JSON.stringify(text)}`); return "typed name and colour read"; } },
  { slug: "css-gradient-animator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Colour 1", { exact: true }).fill("rgb(255, 0, 0)"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "animated-gradient.css", `unexpected download name: ${name}`); assert(text.includes("background: linear-gradient(135deg, #ff0000, #4ecdc4, #45b7d1, #96ceb4);\n  background-size: 400% 400%;\n  animation: gradient-shift 15s ease infinite;") && text.startsWith("@keyframes gradient-shift {"), `animated gradient mismatch: ${JSON.stringify(text)}`); return "rgb() colour with commas read"; } },
  { slug: "css-card-generator", clicks: [/^Generate CSS$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Text colour", { exact: true }).fill("black"); await page.getByLabel("Background colour", { exact: true }).fill("white"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "card.css", `unexpected download name: ${name}`); assert(text.startsWith("/* Text on background contrast: 21.00:1 (WCAG AAA). */\n\n.card {\n  background: #ffffff;\n  color: #000000;\n  border-radius: 12px;\n  padding: 24px;\n  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);\n  transition:"), `card mismatch: ${JSON.stringify(text)}`); return "measured contrast and read colours"; } },
  { slug: "currency-converter", clicks: [/^Convert currency$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Amount", { exact: true }).fill("250"); await page.getByLabel(/^Exchange rate/).fill("0.92"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "currency-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("250.00 USD = 230.00 EUR\n\nRate used: 1 USD = 0.92 EUR\n") && text.includes("not a live market rate"), `currency output mismatch: ${JSON.stringify(text)}`); return "typed rate used, no built-in rate"; } },
  { slug: "unit-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("What to convert", { exact: true }).selectOption("temperature"); await page.getByLabel("Value", { exact: true }).fill("100"); await page.getByLabel("From", { exact: true }).selectOption("°C"); await page.getByLabel("To", { exact: true }).selectOption("°F"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "unit-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("100 °C = 212 °F\n"), `unit-converter output mismatch: ${JSON.stringify(text)}`); return "category switch and temperature formula verified"; } },
  { slug: "length-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("1"); await page.getByLabel("From", { exact: true }).selectOption("mi"); await page.getByLabel("To", { exact: true }).selectOption("ft"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "length-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("1 mi = 5,280 ft\n"), `length-converter output mismatch: ${JSON.stringify(text)}`); return "exact mile verified"; } },
  { slug: "weight-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("1"); await page.getByLabel("From", { exact: true }).selectOption("lb"); await page.getByLabel("To", { exact: true }).selectOption("g"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "weight-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("1 lb = 453.59237 g\n"), `weight-converter output mismatch: ${JSON.stringify(text)}`); return "exact pound verified"; } },
  { slug: "temperature-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("98.6"); await page.getByLabel("From", { exact: true }).selectOption("°F"); await page.getByLabel("To", { exact: true }).selectOption("°C"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "temperature-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("98.6 °F = 37 °C\n"), `temperature-converter output mismatch: ${JSON.stringify(text)}`); return "temperature formula verified"; } },
  { slug: "area-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("1"); await page.getByLabel("From", { exact: true }).selectOption("acre"); await page.getByLabel("To", { exact: true }).selectOption("ft²"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "area-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("1 acre = 43,560 ft²\n"), `area-converter output mismatch: ${JSON.stringify(text)}`); return "exact acre verified"; } },
  { slug: "speed-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("36"); await page.getByLabel("From", { exact: true }).selectOption("km/h"); await page.getByLabel("To", { exact: true }).selectOption("m/s"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "speed-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("36 km/h = 10 m/s\n"), `speed-converter output mismatch: ${JSON.stringify(text)}`); return "exact speed verified"; } },
  { slug: "time-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("1"); await page.getByLabel("From", { exact: true }).selectOption("year"); await page.getByLabel("To", { exact: true }).selectOption("day"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "time-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("1 year = 365 day\n"), `time-converter output mismatch: ${JSON.stringify(text)}`); return "year assumption applied"; } },
  { slug: "data-storage-converter", clicks: [/^Convert$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Value", { exact: true }).fill("1"); await page.getByLabel("From", { exact: true }).selectOption("GB"); await page.getByLabel("To", { exact: true }).selectOption("MB"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "data-storage-conversion.txt", `unexpected download name: ${name}`); assert(text.startsWith("1 GB = 1,000 MB\n"), `data-storage-converter output mismatch: ${JSON.stringify(text)}`); return "decimal gigabyte verified"; } },
  { slug: "http-status-lookup", clicks: [/^Look up$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Status code, class or keyword", { exact: true }).fill("413"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "http-status.txt", `unexpected download name: ${name}`); assert(text.startsWith("413 Content Too Large\nClass: 4xx Client error\nMeaning: "), `http-status-lookup output mismatch: ${JSON.stringify(text)}`); return "registry name verified"; } },
  { slug: "mime-type-finder", clicks: [/^Find type$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("File extension, file name or media type", { exact: true }).fill("photo.JPEG"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "mime-type.txt", `unexpected download name: ${name}`); assert(text === ".jpeg = image/jpeg", `mime-type-finder output mismatch: ${JSON.stringify(text)}`); return "extension read from a file name"; } },
  { slug: "user-agent-parser", clicks: [/^Read user agent$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("User agent", { exact: true }).fill("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.86"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "user-agent.txt", `unexpected download name: ${name}`); assert(text.startsWith("Browser: Microsoft Edge 131.0.2903.86\nEngine: Blink\nOperating system: Windows 10 or 11\nDevice type: Desktop or laptop\n"), `user-agent-parser output mismatch: ${JSON.stringify(text)}`); return "Edge not mistaken for Chrome"; } },
  { slug: "ip-address-inspector", clicks: [/^Inspect address$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("IP address", { exact: true }).fill("192.168.1.10/24"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "ip-address.txt", `unexpected download name: ${name}`); assert(text.startsWith("IPv4 address: 192.168.1.10\nKind: Private network (192.168.0.0/16)\n") && text.includes("Usable host range: 192.168.1.1 to 192.168.1.254 (254 hosts)"), `ip-address-inspector output mismatch: ${JSON.stringify(text)}`); return "network range verified"; } },
  { slug: "color-code-converter", typeText: "#ff0000", clicks: [/^Convert colours$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "colors.txt", `unexpected download name: ${name}`); assert(text.startsWith("#ff0000\n  HEX: #ff0000\n  RGB: rgb(255, 0, 0)\n  HSL: hsl(0, 100%, 50%)\n  HSV: hsv(0, 100%, 100%)\n  CMYK: cmyk(0%, 100%, 100%, 0%)\n  CSS name: red\n"), `color-code-converter output mismatch: ${JSON.stringify(text)}`); return "all forms verified"; } },
  { slug: "wcag-color-pair", clicks: [/^Check contrast$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Text colour", { exact: true }).fill("#777777"); await page.getByLabel("Background colour", { exact: true }).fill("white"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "contrast.txt", `unexpected download name: ${name}`); assert(text.startsWith("Contrast ratio: 4.47:1\n") && text.includes("FAIL  Normal text, level AA (4.5:1)") && text.includes("darker #767676"), `wcag-color-pair output mismatch: ${JSON.stringify(text)}`); return "ratio not rounded up, nearest passing colour given"; } },
  { slug: "color-accessibility-checker", typeText: "Text: #ffffff\nBackground: #000000\nMuted: #777777", clicks: [/^Compare colours$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "palette-contrast.txt", `unexpected download name: ${name}`); assert(text.startsWith("Colours: 3\nPairs: 3 ") && text.includes("Text + Background   21.00:1  AAA") && text.includes("Text + Muted         4.47:1  AA for large text only"), `color-accessibility-checker output mismatch: ${JSON.stringify(text)}`); return "pairs counted once"; } },
  { slug: "tint-shade-generator", clicks: [/^CSS variables$/i, /^Create scale$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Base colour", { exact: true }).fill("#000000"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "color-scale.txt", `unexpected download name: ${name}`); assert(text.startsWith(":root {\n  --brand-50: #e6e6e6;\n") && text.includes("  --brand-500: #000000;"), `tint-shade-generator output mismatch: ${JSON.stringify(text)}`); return "typed colour is step 500"; } },
  { slug: "color-harmony-generator", clicks: [/^Triadic$/i, /^Create scheme$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Base colour", { exact: true }).fill("red"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "color-scheme.txt", `unexpected download name: ${name}`); assert(text === "#ff0000  hsl(0, 100%, 50%)  base colour\n#00ff00  hsl(120, 100%, 50%)  hue turned +120°\n#0000ff  hsl(240, 100%, 50%)  hue turned +240°", `color-harmony-generator output mismatch: ${JSON.stringify(text)}`); return "triad verified"; } },
  { slug: "random-color-generator", clicks: [/^Generate 6 colours$/i, /^Download result$/i],
    check: async (b, name) => { const lines = b.toString("utf8").split("\n"); assert(name === "random-colors.txt", `unexpected download name: ${name}`); assert(lines.length === 6 && lines.every((line) => /^#[0-9a-f]{6}$/.test(line)), `random-color-generator output mismatch: ${JSON.stringify(lines)}`); return "six hex colours"; } },
  { slug: "color-palette-generator", clicks: [/^Triadic$/i, /^Create palette$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Base colour", { exact: true }).fill("navy"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "color-palette.txt", `unexpected download name: ${name}`); assert(text.startsWith("#000080  hsl(240, 100%, 25.1%)  base colour\n#800000  ") && text.split("\n").length === 3, `color-palette-generator output mismatch: ${JSON.stringify(text)}`); return "base colour kept in the palette"; } },
  { slug: "css-button-generator", clicks: [/^Generate button$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Button colour", { exact: true }).fill("navy"); await page.getByLabel("Button text", { exact: true }).fill("Save <now>"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "button.css.txt", `unexpected download name: ${name}`); assert(text.includes("background: #000080;") && text.includes("color: #ffffff;") && text.includes("rgba(0, 0, 128, 0.25)") && text.endsWith('<button class="btn" type="button">Save &lt;now&gt;</button>'), `css-button-generator output mismatch: ${JSON.stringify(text)}`); return "colour name read, label escaped"; } },
  { slug: "css-loader-generator", clicks: [/^Dots$/i, /^Generate loader$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Loader colour", { exact: true }).fill("#f00"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "loader.css.txt", `unexpected download name: ${name}`); assert(text.includes(".loader-dots span") && text.includes("background: #ff0000;") && !text.includes("loader-spin"), `css-loader-generator output mismatch: ${JSON.stringify(text)}`); return "chosen loader type written"; } },
  { slug: "shadow-layer-generator", clicks: [/^Generate shadow$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Shadow colour", { exact: true }).fill("black"); await page.getByLabel("Layers (1 to 10)", { exact: true }).fill("2"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "shadow.css", `unexpected download name: ${name}`); assert(text === ".shadow-layered {\n  box-shadow:\n    2px 2px 4px rgba(0, 0, 0, 0.27),\n    4px 4px 8px rgba(0, 0, 0, 0.24);\n}", `shadow-layer-generator output mismatch: ${JSON.stringify(text)}`); return "layers verified"; } },
  { slug: "svg-blob-generator", clicks: [/^Generate shape$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Fill colour", { exact: true }).fill("red"); await page.getByLabel("Points (3 to 20)", { exact: true }).fill("5"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "blob.svg", `unexpected download name: ${name}`); assert(/^<svg viewBox="0 0 300 300" xmlns="http:\/\/www\.w3\.org\/2000\/svg">\n  <path d="M [\d.]+ [\d.]+( Q [\d.]+ [\d.]+ [\d.]+ [\d.]+){5} Z" fill="#ff0000" \/>\n<\/svg>$/.test(text), `svg-blob-generator output mismatch: ${JSON.stringify(text)}`); return "five-point closed shape"; } },
  { slug: "svg-pattern-generator", clicks: [/^Grid$/i, /^Generate pattern$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Pattern colour", { exact: true }).fill("red"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "pattern.svg", `unexpected download name: ${name}`); assert(text.includes('<rect width="20" height="20" fill="none" stroke="#ff0000" stroke-width="0.5"/>'), `svg-pattern-generator output mismatch: ${JSON.stringify(text)}`); return "grid pattern verified"; } },
  { slug: "time-zone-converter", clicks: [/^Convert time$/i, /^Download result$/i], steps: async (page) => { await page.getByLabel("Date and time", { exact: true }).fill("2026-07-01 12:00"); await page.getByLabel("From time zone", { exact: true }).fill("America/New_York"); await page.getByLabel("To time zone", { exact: true }).fill("Europe/Paris"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "time-zone-conversion.txt", `unexpected download name: ${name}`); assert(text === "2026-07-01 12:00 Wednesday in America/New_York (UTC-04:00)\n= 2026-07-01 18:00 Wednesday in Europe/Paris (UTC+02:00)\nEurope/Paris is 6 hours ahead of America/New_York on this date.\nUTC: 2026-07-01T16:00:00Z", `time zone output mismatch: ${JSON.stringify(text)}`); return "summer time applied on both sides"; } },
  { slug: "page-speed-estimator", typeText: "<html><head><script src=\"a.js\"></script><script src=\"b.js\" defer></script></head><body><img src=\"1.png\"><!-- <img src=x> --></body></html>", clicks: [/^Check page weight$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "page-weight.txt", `unexpected download name: ${name}`); assert(text.includes("Scripts: 2 (2 linked, 0 inline)") && text.includes("Images: 1\n") && text.includes("1 script in the head loads without async") && !/TTFB|FCP|LCP/.test(text), `page weight output mismatch: ${JSON.stringify(text)}`); return "counts verified, no invented timings"; } },
  { slug: "meta-tag-analyzer", typeText: "<html lang=\"en\"><head><title>Tom &amp; Jo</title><!-- <meta name=\"description\" content=\"hidden\"> --><meta name=\"description\" content=\"Caf&eacute; menu\"></head></html>", clicks: [/^Analyze tags$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "meta-tags.txt", `unexpected download name: ${name}`); assert(text.startsWith("Title: Tom & Jo (8 characters)\nDescription: Café menu (9 characters)\nCanonical address: not found\n") && text.includes("Page language: en") && !/too long/i.test(text), `meta tag report mismatch: ${JSON.stringify(text)}`); return "title and description read, comment ignored"; } },
  { slug: "serp-preview", clicks: [/^Build preview$/i], steps: async (page) => { await page.getByLabel(/^Page title/).fill("PDF Tools | DocTools"); await page.getByLabel("Page address", { exact: true }).fill("https://example.com/tools/merge?x=1"); await page.getByLabel(/^Description/).fill("Merge files."); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "serp-preview.txt", `unexpected download name: ${name}`); assert(text.startsWith("Title: PDF Tools | DocTools\nTitle length: 20 characters\nAddress shown: https://example.com › tools › merge\nDescription: Merge files.\nDescription length: 12 characters\n"), `serp preview mismatch: ${JSON.stringify(text)}`); return "title with a | kept whole"; } },
  { slug: "robots-txt-tester", typeText: "User-agent: *\nDisallow: /admin\nAllow: /admin/public\n", clicks: [/^Test path$/i], steps: async (page) => { await page.getByLabel("Path or address to test", { exact: true }).fill("/admin/public/page"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "robots-test.txt", `unexpected download name: ${name}`); assert(text.startsWith("ALLOWED: /admin/public/page for any crawler\nDeciding rule: Allow: /admin/public (line 3)\nGroup used: User-agent: *\n\nOther matching rules (1):\nDisallow: /admin (line 2)"), `robots verdict mismatch: ${JSON.stringify(text)}`); return "longest rule decided"; } },
  { slug: "html-sitemap-generator", typeText: "https://example.com/?a=1&b=2\nhttps://example.com/about", clicks: [/^Generate sitemap$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sitemap.html", `unexpected download name: ${name}`); assert(text.includes("<title>Sitemap</title>") && text.includes('<li><a href="https://example.com/?a=1&amp;b=2">https://example.com/?a=1&amp;b=2</a></li>') && (text.match(/<li>/g) || []).length === 2, `sitemap mismatch: ${JSON.stringify(text)}`); return "two escaped links"; } },
  { slug: "css-analyzer", typeText: "/* .x { color: #000; } */\n#abc, .card { color: #FFF; content: \"} #123456 {\"; }\n@media (min-width: 600px) { .card { color: #fff !important } }", clicks: [/^Analyze CSS$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "css-analysis.txt", `unexpected download name: ${name}`); assert(text.includes("Rules: 2\nSelectors: 3\nDeclarations: 3\n") && text.includes("!important declarations: 1\nComments: 1") && text.includes("colour functions (1):\n#fff\n"), `css analysis mismatch: ${JSON.stringify(text)}`); return "counts verified by hand"; } },
  { slug: "js-dependency-analyzer", typeText: "import React from \"react\";\n// import x from \"commented\";\nconst fs = require(\"node:fs\");\nexport * from \"./utils\";", clicks: [/^Analyze imports$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "js-dependencies.txt", `unexpected download name: ${name}`); assert(text.startsWith("Statements found: 3\nimport: 1 | export from: 1 | require(): 1 | import(): 0\n\nPackages (1):\nreact: 1 time\n\nNode.js built-ins (1):\nnode:fs: 1 time\n\nLocal files (1):\n./utils: 1 time"), `js dependency mismatch: ${JSON.stringify(text)}`); return "comment ignored, three groups"; } },
  { slug: "xml-to-csv", typeText: "<people><person id=\"1\"><name>Alice &amp; Co</name></person><person id=\"2\"><name>Bob, Jr</name></person></people>", clicks: [/^Convert to CSV$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "data.csv", `unexpected download name: ${name}`); assert(text === "[@id],name\n1,Alice & Co\n2,\"Bob, Jr\"", `xml to csv mismatch: ${JSON.stringify(text)}`); return "rows without a <record> tag"; } },
  { slug: "json-to-table", typeText: "[{\"name\":\"Alice\",\"id\":12345678901234567890},{\"name\":\"Bob\",\"tag\":\"x\"}]", clicks: [/^Convert to table$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "table.txt", `unexpected download name: ${name}`); assert(text === "name  | id                   | tag\n------+----------------------+----\nAlice | 12345678901234567890 |\nBob   |                      | x", `json table mismatch: ${JSON.stringify(text)}`); return "all keys and every digit kept"; } },
  { slug: "uuid-generator", clicks: [/^Generate UUID$/i, /^Download result$/i],
    check: async (b, name) => { const list = b.toString("utf8").trim().split("\n"); assert(name === "uuids.txt", `unexpected download name: ${name}`); assert(list.length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(list[0]), `not a v4 UUID: ${list[0]}`); return "downloaded value is a valid version 4 UUID"; } },
  { slug: "percentage-calculator", clicks: [/^Calculate percentages$/i], steps: async (page) => {
      await page.getByLabel("Number", { exact: true }).fill("200");
      await page.getByLabel("Percentage (%)", { exact: true }).fill("15");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "percentage-results.txt", `unexpected download name: ${name}`); assert(text === "15% of 200 = 30.00\n200 is 93.02% of 215\nIncrease 200 by 15% = 230.00\nDecrease 200 by 15% = 170.00", `percentage report mismatch: ${JSON.stringify(text)}`); return "percentage, comparison, increase, and decrease values verified"; } },
  { slug: "bmi-calculator", clicks: [/^Calculate BMI$/i], steps: async (page) => {
      await page.getByLabel("Weight (kg)", { exact: true }).fill("70");
      await page.getByLabel("Height (cm)", { exact: true }).fill("175");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "bmi-results.txt", `unexpected download name: ${name}`); assert(text === "BMI: 22.9\nCategory: Normal weight\n\nHealthy range: 18.5 - 24.9\nYour weight: 70 kg\nYour height: 175 cm", `BMI report mismatch: ${JSON.stringify(text)}`); return "BMI estimate, category, and result report verified"; } },
  { slug: "average-calculator", typeText: "10, 20, 20, 40, 50", clicks: [/^Calculate statistics$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "average-results.txt", `unexpected download name: ${name}`); assert(text === "Count: 5\nSum: 140\nMean: 28.0000\nMedian: 20\nMode: 20\nMin: 10\nMax: 50\nRange: 40", `average report mismatch: ${JSON.stringify(text)}`); return "count, sum, mean, median, mode, minimum, maximum, and range verified"; } },
  { slug: "discount-calculator", clicks: [/^Calculate discount$/i], steps: async (page) => {
      await page.getByLabel("Original Price ($)", { exact: true }).fill("99.99");
      await page.getByLabel("Discount (%)", { exact: true }).fill("25");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "discount-results.txt", `unexpected download name: ${name}`); assert(text === "Original Price: $99.99\nDiscount: 25% (-$25.00)\nFinal Price: $74.99", `discount report mismatch: ${JSON.stringify(text)}`); return "discount amount and final price verified"; } },
  { slug: "tip-calculator", clicks: [/^Calculate tip$/i], steps: async (page) => {
      await page.getByLabel("Bill Amount ($)", { exact: true }).fill("85");
      await page.getByLabel("Tip (%)", { exact: true }).fill("18");
      await page.getByLabel("Split Between", { exact: true }).fill("2");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "tip-results.txt", `unexpected download name: ${name}`); assert(text === "Bill: $85.00\nTip (18%): $15.30\nTotal: $100.30\nPer person: $50.15", `tip report mismatch: ${JSON.stringify(text)}`); return "tip, total, and per-person share verified"; } },
  { slug: "loan-calculator", clicks: [/^Calculate loan payment$/i], steps: async (page) => {
      await page.getByLabel("Loan Amount ($)", { exact: true }).fill("250000");
      await page.getByLabel("Annual Interest Rate (%)", { exact: true }).fill("6.5");
      await page.getByLabel("Loan Term (Years, max 100)", { exact: true }).fill("30");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "loan-results.txt", `unexpected download name: ${name}`); assert(text === "Monthly Payment: $1580.17\nTotal Payment: $568861.22\nTotal Interest: $318861.22\nInterest/Principal Ratio: 127.5%", `loan report mismatch: ${JSON.stringify(text)}`); return "monthly payment, total cost, interest, and ratio verified"; } },
  { slug: "age-calculator", clicks: [/^Calculate age$/i], steps: async (page) => {
      const today = new Date();
      const dob = new Date(today.getFullYear() - 25, today.getMonth(), today.getDate());
      await page.getByLabel("Date of Birth", { exact: true }).fill(`${dob.getFullYear()}-${String(dob.getMonth() + 1).padStart(2, "0")}-${String(dob.getDate()).padStart(2, "0")}`);
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "age-results.txt", `unexpected download name: ${name}`); assert(/^Age: 25 years, 0 months, 0 days\nTotal days lived: [\d,]+\nTotal weeks: [\d,]+\nNext birthday in: (365|366) days$/.test(text), `age report mismatch: ${JSON.stringify(text)}`); return "age and next birthday report verified"; } },
  { slug: "date-difference-calculator", clicks: [/^Calculate difference$/i], steps: async (page) => {
      await page.getByLabel("Start Date", { exact: true }).fill("2024-01-01");
      await page.getByLabel("End Date", { exact: true }).fill("2025-12-31");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "date-difference-results.txt", `unexpected download name: ${name}`); assert(text === "Difference: 730 days\nWeeks: 104.3\nMonths: 24.0\nYears: 2.00", `date difference report mismatch: ${JSON.stringify(text)}`); return "day, week, month, and year differences verified"; } },
  { slug: "time-duration-calculator", clicks: [/^Calculate duration$/i], steps: async (page) => {
      await page.getByLabel("Hours", { exact: true }).nth(0).fill("2");
      await page.getByLabel("Minutes (0-59)", { exact: true }).nth(0).fill("30");
      await page.getByLabel("Hours", { exact: true }).nth(1).fill("1");
      await page.getByLabel("Minutes (0-59)", { exact: true }).nth(1).fill("45");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "time-duration-results.txt", `unexpected download name: ${name}`); assert(text === "Total: 4h 15m\nIn minutes: 255\nIn seconds: 15300\nIn hours: 4.25", `duration report mismatch: ${JSON.stringify(text)}`); return "combined duration and time-unit conversions verified"; } },
  { slug: "emi-calculator", clicks: [/^Calculate EMI$/i], steps: async (page) => {
      await page.getByLabel("Loan Amount ($)", { exact: true }).fill("100000");
      await page.getByLabel("Annual Interest (%)", { exact: true }).fill("8");
      await page.getByLabel("Tenure (months)", { exact: true }).fill("60");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "emi-results.txt", `unexpected download name: ${name}`); assert(text === "Monthly EMI: $2027.64\nTotal Payment: $121658.37\nTotal Interest: $21658.37", `EMI report mismatch: ${JSON.stringify(text)}`); return "monthly EMI, total payment, and interest verified"; } },
  { slug: "mortgage-calculator", clicks: [/^Calculate mortgage$/i], steps: async (page) => {
      await page.getByLabel("Home Price ($)", { exact: true }).fill("350000");
      await page.getByLabel("Down Payment (%)", { exact: true }).fill("20");
      await page.getByLabel("Interest Rate (%)", { exact: true }).fill("6.5");
      await page.getByLabel("Loan Term (years)", { exact: true }).fill("30");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "mortgage-results.txt", `unexpected download name: ${name}`); assert(text === "Home Price: $350,000\nDown Payment: $70,000 (20%)\nLoan Amount: $280,000\n\nMonthly Payment: $1769.79\nTotal Paid: $637124.57\nTotal Interest: $357124.57", `mortgage report mismatch: ${JSON.stringify(text)}`); return "down payment, loan, monthly payment, and interest verified"; } },
  { slug: "compound-interest-calculator", clicks: [/^Calculate interest$/i], steps: async () => {},
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "compound-interest-results.txt", `unexpected download name: ${name}`); assert(text.includes("Final Amount: $16470.09"), `compound report mismatch: ${JSON.stringify(text)}`); return "final amount verified"; } },
  { slug: "profit-margin-calculator", clicks: [/^Calculate margin$/i], steps: async () => {},
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "profit-margin-results.txt", `unexpected download name: ${name}`); assert(text.endsWith("Profit Margin: 50.00%\nMarkup: 100.00%"), `margin report mismatch: ${JSON.stringify(text)}`); return "margin and markup verified"; } },
  { slug: "roi-calculator", clicks: [/^Calculate ROI$/i], steps: async (page) => {
      await page.getByLabel("Initial Investment ($)", { exact: true }).fill("10000");
      await page.getByLabel("Final Value ($)", { exact: true }).fill("15000");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "roi-results.txt", `unexpected download name: ${name}`); assert(text === "Investment: $10,000\nFinal Value: $15,000\n\nProfit/Loss: $5,000\nROI: 50.00%", `ROI report mismatch: ${JSON.stringify(text)}`); return "profit and return percentage verified"; } },
  { slug: "break-even-calculator", clicks: [/^Calculate break-even$/i], steps: async (page) => {
      await page.getByLabel("Fixed Costs ($)", { exact: true }).fill("10000");
      await page.getByLabel("Price Per Unit ($)", { exact: true }).fill("50");
      await page.getByLabel("Variable Cost Per Unit ($)", { exact: true }).fill("20");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "break-even-results.txt", `unexpected download name: ${name}`); assert(text === "Fixed Costs: $10,000\nPrice/Unit: $50\nVariable Cost/Unit: $20\nContribution Margin: $30\n\nBreak-even Units: 334\nBreak-even Revenue: $16,700", `break-even report mismatch: ${JSON.stringify(text)}`); return "contribution margin, break-even units, and revenue verified"; } },
  { slug: "sales-tax-calculator", clicks: [/^Calculate sales tax$/i], steps: async (page) => {
      await page.getByLabel("Amount ($)", { exact: true }).fill("100");
      await page.getByLabel("Tax Rate (%)", { exact: true }).fill("8.25");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "sales-tax-results.txt", `unexpected download name: ${name}`); assert(text === "Subtotal: $100.00\nTax Rate: 8.25%\nTax Amount: $8.25\nTotal: $108.25", `sales tax report mismatch: ${JSON.stringify(text)}`); return "subtotal, tax amount, and total verified"; } },
  { slug: "fuel-cost-calculator", clicks: [/^Calculate fuel cost$/i], steps: async (page) => {
      await page.getByLabel("Distance (miles)", { exact: true }).fill("300");
      await page.getByLabel("Fuel Efficiency (MPG)", { exact: true }).fill("25");
      await page.getByLabel("Fuel Price ($/gallon)", { exact: true }).fill("3.5");
    },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "fuel-cost-results.txt", `unexpected download name: ${name}`); assert(text === "Distance: 300 miles\nEfficiency: 25 MPG\nFuel Price: $3.5/gal\n\nFuel Needed: 12.0 gallons\nTotal Cost: $42.00\nCost per Mile: $0.140", `fuel report mismatch: ${JSON.stringify(text)}`); return "fuel quantity, trip cost, and cost per mile verified"; } },
  // -------- picture pixel tools: the downloaded PNG is decoded and its pixels compared --------
  ...[
    ["image-color-inverter", /^Invert$/i, HALF, "half-inverted.png", (p) => { assert(p.at(0, 0)[0] === 255 && p.at(7, 3)[0] === 0, "left should be white and right black"); return "negative"; }],
    ["image-threshold", /^Apply threshold$/i, HALF, "half-threshold.png", (p) => { assert(p.at(0, 0)[0] === 0 && p.at(7, 3)[0] === 255, "halves changed"); return "black and white kept"; }],
    ["image-posterize", /^Posterize$/i, GREY64, "grey64-posterized.png", (p) => { assert(p.at(0, 0).slice(0, 3).join() === "85,85,85", `64 should snap to 85 with 4 levels, got ${p.at(0, 0)}`); return "64 -> 85"; }],
    ["image-gamma", /^Adjust$/i, GREY64, "grey64-gamma.png", (p) => { const want = Math.round(255 * Math.pow(64 / 255, 1 / 1.5)); assert(p.at(1, 1)[0] === want, `expected ${want}, got ${p.at(1, 1)[0]}`); return `64 -> ${want}`; }],
    ["image-color-quantizer", /^Reduce colours$/i, GRADIENT, "gradient-quantized.png", (p) => { const seen = new Set(); for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) seen.add(p.at(x, y).join()); assert(p.width === 64 && p.height === 48, "size changed"); assert(seen.size === 8, `expected 8 colours, got ${seen.size}`); return `${seen.size} colours`; }],
    ["image-edge-detector", /^Find edges$/i, HALF, "half-edges.png", (p) => { const row = [0, 1, 2, 3, 4, 5, 6, 7].map((x) => p.at(x, 0)[0]).join(); assert(row === "0,0,0,255,255,0,0,0", `edge row was ${row}`); assert(p.at(0, 0)[3] === 255, "border pixel is see-through"); return "edge at the middle only"; }],
    ["adjust-brightness", /^Adjust brightness$/i, GREY64, "grey64-brightness.png", (p) => { assert(p.at(0, 0)[0] === 77, `64 x 1.2 should be 77, got ${p.at(0, 0)[0]}`); return "64 -> 77"; }],
    ["adjust-contrast", /^Adjust contrast$/i, GREY64, "grey64-contrast.png", (p) => { assert(p.at(0, 0)[0] === 51, `expected 51, got ${p.at(0, 0)[0]}`); return "64 -> 51"; }],
    ["image-saturation", /^Adjust saturation$/i, GRADIENT, "gradient-saturation.png", (p) => { const [r, g, b] = p.at(60, 2); assert(r > 240 && g < 10, `vivid red expected at the right edge, got ${[r, g, b]}`); const grey = p.at(0, 0); assert(grey.slice(0, 3).join() === "0,0,0", "black changed"); return "more vivid"; }],
    ["blur-image", /^Blur$/i, HALF, "half-blurred.png", (p) => { const l = p.at(3, 2)[0], r = p.at(4, 2)[0]; assert(l > 40 && l < 127 && l + r === 255, `edge should be soft and even, got ${l} and ${r}`); assert(p.at(0, 2)[0] < l && p.at(7, 2)[0] > r, "blur does not fade outwards"); return `edge ${l}/${r}`; }],
    ["sharpen-image", /^Sharpen$/i, STEP, "step-sharpened.png", (p) => { const l = p.at(19, 2)[0], r = p.at(20, 2)[0]; assert(l < 100 && r > 200 && l + r === 300, `edge should overshoot, got ${l} and ${r}`); assert(p.at(0, 2)[0] === 100 && p.at(39, 2)[0] === 200, "flat areas changed"); return `edge ${l}/${r}`; }],
    ["image-pixelate", /^Pixelate$/i, GRADIENT, "gradient-pixelated.png", (p) => { assert(p.at(0, 0).join() === p.at(9, 9).join(), "first block is not one colour"); assert(p.at(0, 0).join() !== p.at(10, 0).join(), "blocks do not differ"); assert(p.at(0, 0).slice(0, 3).join() === "18,23,18", `block average was ${p.at(0, 0)}`); return "10-pixel blocks"; }],
    ["image-background-blur", /^Blur background$/i, GRADIENT, "gradient-focus.png", (p) => { assert(p.at(32, 24).slice(0, 3).join() === "128,120,112", `middle changed: ${p.at(32, 24)}`); assert(p.at(0, 0).slice(0, 3).join() !== "0,0,0", "corner not blurred"); return "middle exact, corner blurred"; }],
    ["image-filters", /^Apply filter$/i, GRADIENT, "gradient-filtered.png", (p) => { const [r, g, b] = p.at(60, 2); assert(r === g && g === b && r === Math.round(0.2126 * 240 + 0.7152 * 10 + 0.0722 * 124), `grey value was ${[r, g, b]}`); return `grey ${r}`; }],
    ["image-histogram", /^Make histogram$/i, HALF, "half-histogram.png", (p) => { assert(p.width === 532 && p.height === 220, `chart size ${p.width}x${p.height}`); assert(p.at(10, 10)[0] === 235 && p.at(10 + 510, 10)[0] === 235 && p.at(10 + 200, 100)[0] === 20, "bars are not at 0 and 255 only"); return "bars at 0 and 255"; }],
  ].map(([slug, action, fixture, wantName, look]) => ({ slug, files: [fixture], waitAfterUpload: 800, clicks: [action], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === wantName, `unexpected download name: ${name}`); assert(isPng(b), "not a PNG"); const png = PngReader.sync.read(b); const at = (x, y) => Array.from(png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 4)); return look({ width: png.width, height: png.height, at }); } })),
  { slug: "image-channel-splitter", files: [HALF], waitAfterUpload: 800, clicks: [/^Split channels$/i], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === "image-channel-splitter.zip" && isZip(b), `expected a ZIP, got ${name}`); const z = await JSZip.loadAsync(b); const names = Object.keys(z.files).sort().join(); assert(names === "half-blue.png,half-green.png,half-red.png", `files: ${names}`); return names; } },
  { slug: "image-orientation-fixer", files: [SIDEWAYS], waitAfterUpload: 800, clicks: [/^Fix orientation$/i], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === "sideways-upright.jpg", `unexpected download name: ${name}`); assert(isJpg(b), "not a JPG"); const size = jpgSize(b); assert(size.w === 20 && size.h === 40, `expected 20x40, got ${size.w}x${size.h}`); assert(!b.includes(Buffer.from("Exif")), "turn note still stored"); return "20x40 upright, no stored note"; } },
  // -------- picture converters, turns and checkers on the shared engines --------
  ...[
    ["png-to-jpg", ALPHA, "alpha.jpg", (b) => { assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 4 && z.h === 2, `size ${z.w}x${z.h}`); return "jpg 4x2"; }],
    ["jpg-to-png", QUAD_JPG, "quad.png", (b) => { const p = readPng(b); assert(p.width === 80 && p.height === 60, "size changed"); const [r, g, bl] = p.at(10, 10); assert(r > 235 && g < 25 && bl < 25, `top left should be red, got ${[r, g, bl]}`); return "png 80x60, red corner"; }],
    ["webp-to-png", QUAD_WEBP, "quad.png", (b) => { const p = readPng(b); assert(p.at(0, 0).join() === "255,0,0,255" && p.at(7, 0).join() === "0,255,0,255" && p.at(0, 5).join() === "0,0,255,255" && p.at(7, 5).join() === "255,255,0,255", "corner colours changed"); return "all four corners exact"; }],
    ["bmp-to-png", QUAD_BMP, "quad.png", (b) => { const p = readPng(b); assert(p.width === 8 && p.height === 6 && p.at(0, 0).join() === "255,0,0,255" && p.at(7, 5).join() === "255,255,0,255", "pixels changed"); return "exact, not upside down"; }],
    ["webp-to-jpg", QUAD_WEBP, "quad.jpg", (b) => { assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 8 && z.h === 6, `size ${z.w}x${z.h}`); return "jpg 8x6"; }],
    ["gif-to-jpg", QUAD_GIF, "quad-3frames.jpg", (b) => { assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 8 && z.h === 6, `size ${z.w}x${z.h}`); return "jpg 8x6"; }],
    ["jpg-to-webp", QUAD_JPG, "quad.webp", (b) => { assert(isWebp(b), "not a WebP"); return "webp"; }],
    ["png-to-webp", ALPHA, "alpha.webp", (b) => { assert(isWebp(b), "not a WebP"); return "webp"; }],
  ].map(([slug, fixture, wantName, look]) => ({ slug, files: [fixture], waitAfterUpload: 800, clicks: [/^Convert to (JPG|PNG|WebP)$/], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === wantName, `unexpected download name: ${name}`); return look(b); } })),
  ...[
    ["image-rotator", /^Rotate$/, "half-rotated.png", (p) => { assert(p.width === 4 && p.height === 8, `size ${p.width}x${p.height}`); assert(p.at(0, 0)[0] === 0 && p.at(3, 3)[0] === 0 && p.at(0, 4)[0] === 255 && p.at(3, 7)[0] === 255, "left half should now be the top half"); return "4x8, black on top"; }],
    ["image-flipper", /^Flip$/, "half-flipped.png", (p) => { assert(p.width === 8 && p.height === 4 && p.at(0, 0)[0] === 255 && p.at(7, 3)[0] === 0, "halves did not swap"); return "white now on the left"; }],
    ["image-border", /^Add border$/, "half-bordered.png", (p) => { assert(p.width === 48 && p.height === 44, `size ${p.width}x${p.height}`); assert(p.at(0, 0).join() === "0,0,0,255" && p.at(27, 20).join() === "255,255,255,255" && p.at(28, 20).join() === "0,0,0,255", "picture is not centred in a 20-pixel black border"); return "48x44, picture untouched"; }],
  ].map(([slug, action, wantName, look]) => ({ slug, files: [HALF], waitAfterUpload: 800, clicks: [action], waitForResult: "Your file is ready",
    check: async (b, name) => { assert(name === wantName, `unexpected download name: ${name}`); return look(readPng(b)); } })),
  { slug: "image-transparency-checker", files: [ALPHA], waitAfterUpload: 800, clicks: [/^Check transparency$/], waitForResult: "This picture has see-through areas: 4 of 8 pixels.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "transparency.csv", `unexpected download name: ${name}`); for (const line of ["See-through areas,Yes", "File type (read from the content),PNG", "Fully see-through pixels,2 (25.00%)", "Partly see-through pixels,2 (25.00%)", "Solid pixels,4 (50.00%)", '"3 x 2 pixels, starting 0 from the left and 0 from the top"']) assert(t.includes(line), `missing: ${line} in ${JSON.stringify(t)}`); return "2 clear, 2 partly, 4 solid"; } },
  { slug: "image-format-detector", files: [PNG_NAMED_JPG], waitAfterUpload: 800, clicks: [/^Detect format$/], waitForResult: "quad-named-png.jpg is really a PNG file. Its name does not match.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "file-type.csv", `unexpected download name: ${name}`); for (const line of ["Real file type,PNG", "Does the name match the content,No: the name ends in .jpg but the content is PNG", "Pixel size stored in the file,80 x 60", "MIME type,image/png"]) assert(t.includes(line), `missing: ${line} in ${JSON.stringify(t)}`); return "PNG found behind a .jpg name"; } },
  // -------- viewers, pattern tools, SVG and JSON tools --------
  { slug: "json-formatter", typeText: '{"id":12345678901234567890,"p":1.50,"a":[1,{"b":null}]}', clicks: [/^Format JSON$/, /^Download result$/i],
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "formatted.json", `unexpected download name: ${name}`); assert(text === '{\n  "id": 12345678901234567890,\n  "p": 1.50,\n  "a": [\n    1,\n    {\n      "b": null\n    }\n  ]\n}', `format mismatch: ${JSON.stringify(text)}`); return "long ID and 1.50 kept exactly"; } },
  { slug: "regex-tester", typeText: "10-20 and 3-4", clicks: [/^Run match list$/, /^Download result$/i], steps: async (page) => { await page.getByLabel("Pattern", { exact: true }).fill("(\\d+)-(?<end>\\d+)"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "regex-result.txt", `unexpected download name: ${name}`); assert(text === '2 matches\n1. "10-20" at index 0\n   group 1: "10"\n   group 2: "20"\n   group named end: "20"\n2. "3-4" at index 10\n   group 1: "3"\n   group 2: "4"\n   group named end: "4"', `match list mismatch: ${JSON.stringify(text)}`); return "matches, positions and groups listed"; } },
  { slug: "find-and-replace", typeText: "a.b a+b axb", clicks: [/^Replace all$/, /^Download result$/i], steps: async (page) => { await page.getByLabel("Find", { exact: true }).fill("a.b"); await page.getByLabel("Replace with", { exact: true }).fill("$&"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "replaced.txt", `unexpected download name: ${name}`); assert(text === "$& a+b axb", `replace mismatch: ${JSON.stringify(text)}`); return "search and replacement taken literally"; } },
  { slug: "svg-path-editor", clicks: [/^Generate SVG$/, /^Download SVG$/i], steps: async (page) => { await page.getByLabel("Path data", { exact: true }).fill("M 0 0 L 10 10"); await page.getByLabel("Line colour", { exact: true }).fill("navy"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "path.svg", `unexpected download name: ${name}`); assert(text === '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">\n  <path d="M 0 0 L 10 10" fill="none" stroke="#000080" stroke-width="2" />\n</svg>', `svg mismatch: ${JSON.stringify(text)}`); return "path and parsed colour written"; } },
  { slug: "svg-polygon-generator", clicks: [/^Generate CSS$/, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "CSS clip-path", exact: true }).click(); await page.getByLabel("Sides (3 to 20)", { exact: true }).fill("3"); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "polygon-clip-path.css", `unexpected download name: ${name}`); assert(text === "clip-path: polygon(50% 0%, 100% 100%, 0% 100%);", `clip-path mismatch: ${JSON.stringify(text)}`); return "triangle clip-path"; } },
  { slug: "font-pairing-visualizer", clicks: [/^Generate CSS$/, /^Download result$/i], steps: async (page) => { await page.getByRole("button", { name: "Bebas Neue + Karla", exact: true }).click(); },
    check: async (b, name) => { const text = b.toString("utf8"); assert(name === "fonts.css", `unexpected download name: ${name}`); const url = /@import url\('([^']+)'\);/.exec(text)?.[1]; assert(url === "https://fonts.googleapis.com/css2?family=Bebas+Neue:wght@400&family=Karla:wght@400&display=swap", `import: ${url}`); const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 Chrome/120" } }); assert(res.status === 200, `Google Fonts answered ${res.status}`); const css = await res.text(); assert(css.includes("font-family: 'Bebas Neue'") && css.includes("font-family: 'Karla'"), "served CSS lacks a font"); assert(text.includes("--font-heading: 'Bebas Neue', sans-serif;") && text.includes("h1, h2, h3 { font-family: var(--font-heading); font-weight: 400; }"), `css: ${JSON.stringify(text)}`); return "font link answers with both fonts"; } },
  { slug: "json-to-excel", files: [FIX("big-numbers.json")], waitAfterUpload: 800, clicks: [/^Convert to Excel$/], waitForResult: "1 number too long for a number cell kept as text",
    check: async (b, name) => { assert(name === "big-numbers.xlsx", `unexpected download name: ${name}`); const s = XLSX.read(b, { type: "buffer" }).Sheets.Sheet1; assert(s.A1.v === "name" && s.B1.v === "id" && s.A2.v === "Ana", "headers or name wrong"); assert(s.B2.t === "s" && s.B2.v === "12345678901234567890", "long ID changed"); assert(s.C2.t === "n" && s.C2.v === 1 && s.D2.v === 42, "numbers wrong"); return "long ID kept as text, numbers typed"; } },
  { slug: "color-blindness-simulator", files: [FIX("quad.png")], waitAfterUpload: 1500, clicks: [/^Simulate$/],
    check: async (b, name) => { assert(name === "quad-deuteranopia.png", `unexpected download name: ${name}`); const out = readPng(b), src = readPng(readFileSync(FIX("quad.png"))); assert(out.width === src.width && out.height === src.height, "size changed"); const lin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; const enc = (c) => { const x = Math.min(1, Math.max(0, c)); return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)); }; const M = [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881]; let distinct = new Set(); for (const [x, y] of [[1, 1], [6, 1], [1, 4], [6, 4]]) { const [r, g, bl, a] = src.at(x, y), got = out.at(x, y); const want = [0, 3, 6].map((i) => enc(M[i] * lin(r) + M[i + 1] * lin(g) + M[i + 2] * lin(bl))); assert(want.every((v, i) => Math.abs(v - got[i]) <= 1) && got[3] === a, `pixel ${x},${y}: want ${want}, got ${got}`); distinct.add(got.join()); } assert(distinct.size === 4, "quadrants no longer differ"); return "four colours match the published model"; } },
  { slug: "image-watermark-previewer", files: [PNG], waitAfterUpload: 1500, clicks: [/^Add watermark$/], steps: async (page) => { await page.getByLabel("Watermark text", { exact: true }).fill("MMMM"); await page.getByLabel("Text size in % of the width (1 to 50)", { exact: true }).fill("40"); await page.getByLabel("Opacity in % (1 to 100)", { exact: true }).fill("100"); await page.getByLabel("Text colour", { exact: true }).fill("#ff0000"); },
    check: async (b, name) => { assert(name === "sample-watermarked.png", `unexpected download name: ${name}`); const out = readPng(b), src = readPng(readFileSync(PNG)); assert(out.width === 64 && out.height === 48, "size changed"); let red = 0, same = 0; for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) { const g = out.at(x, y), s = src.at(x, y); if (g.join() === s.join()) same++; else if (g[0] === 255 && g[1] === 0 && g[2] === 0) red++; } assert(red > 150, `only ${red} fully red pixels`); assert(same > 1000, `only ${same} untouched pixels`); for (const [x, y] of [[0, 0], [63, 0], [0, 47], [63, 47]]) assert(out.at(x, y).join() === src.at(x, y).join(), `corner ${x},${y} changed`); return `${red} text pixels, ${same} untouched`; } },
  { slug: "favicon-preview", files: [PNG], waitAfterUpload: 800, clicks: [/^Check favicon$/], waitForResult: "sample.png is a PNG file, 64 x 48, not square.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "favicon-check.csv", `unexpected download name: ${name}`); for (const line of ["Real file type,PNG", "Pixel size,64 x 48", "Sharp in a browser tab (32 pixels or more),Yes", "Sharp as a phone home screen icon (180 pixels or more),No: only 48 pixels"]) assert(t.includes(line), `missing: ${line} in ${JSON.stringify(t)}`); assert(t.includes("Square,\"No. Icons are shown in a square"), "square row missing"); return "type, size and shape reported"; } },
  { slug: "svg-to-png", files: [SVG], waitAfterUpload: 800, clicks: [/^Convert to PNG$/], steps: async (page) => { await page.getByLabel("Width in pixels (0 keeps the SVG's own size)", { exact: true }).fill("128"); },
    check: async (b, name) => { assert(name === "sample.png", `unexpected download name: ${name}`); const p = readPng(b); assert(p.width === 128 && p.height === 96, `size ${p.width}x${p.height}`); assert(p.at(2, 2).join() === "74,85,104,255", `corner ${p.at(2, 2)}`); assert(p.at(64, 48).join() === "160,174,192,255", `centre ${p.at(64, 48)}`); assert(p.at(64, 26).join() === "160,174,192,255" && p.at(64, 20).join() === "74,85,104,255", "circle edge is not where a 2x drawing puts it"); return "128x96, drawn sharp at twice the size"; } },
  { slug: "svg-to-jpg", files: [SVG], waitAfterUpload: 800, clicks: [/^Convert to JPG$/], waitForResult: "SVG to JPG, 64 x 48, the size the SVG states, quality 92",
    check: async (b, name) => { assert(name === "sample.jpg", `unexpected download name: ${name}`); assert(isJpg(b), "not a JPG"); const z = jpgSize(b); assert(z.w === 64 && z.h === 48, `size ${z.w}x${z.h}`); return "jpg 64x48"; } },
  { slug: "image-dpi-checker", files: [QUAD_JPG], waitAfterUpload: 800, clicks: [/^Check DPI$/], waitForResult: "quad.jpg stores 300 DPI.",
    check: async (b, name) => { const t = b.toString("utf8"); assert(name === "dpi.csv", `unexpected download name: ${name}`); for (const line of ["Horizontal DPI,300", "Pixel size,80 x 60", "Print size at the stored DPI,0.27 x 0.20 in (0.68 x 0.51 cm)", "Print size at 300 DPI,0.27 x 0.20 in (0.68 x 0.51 cm)"]) assert(t.includes(line), `missing: ${line} in ${JSON.stringify(t)}`); return "300 DPI read, print size worked out"; } },
];

// ---------- runner ----------
let specs = SPECS;
if (onlySlugs.length) specs = specs.filter((s) => onlySlugs.includes(s.slug));

const OUT = path.join(os.tmpdir(), "doctools-output-audit");
mkdirSync(OUT, { recursive: true });

async function runSpec(context, spec) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e?.message || e).slice(0, 160)));
  const res = { slug: spec.slug, status: "unknown", detail: "", file: "", errors: [] };
  try {
    await page.goto(`${BASE}/${spec.slug}`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await page.waitForTimeout(1200);

    if (spec.files) {
      const input = page.locator("input[type=file]").first();
      await input.waitFor({ state: "attached", timeout: 15_000 });
      await input.setInputFiles(spec.files);
      if (spec.waitForUpload) {
        await page.getByText(spec.waitForUpload, { exact: false }).waitFor({ state: "visible", timeout: SETTLE });
      } else {
        await page.waitForTimeout(spec.waitAfterUpload ?? 4000);
      }
    }
    if (spec.typeText) {
      const ta = page.locator("textarea").first();
      await ta.waitFor({ state: "attached", timeout: 10_000 });
      await ta.fill(spec.typeText);
      await page.waitForTimeout(400);
    }
    if (spec.fill?.password) {
      const pw = page.locator('input[type="password"]');
      const n = await pw.count();
      for (let i = 0; i < n; i++) await pw.nth(i).fill(spec.fill.password);
    }

    if (spec.drawSignature) {
      const canvas = page.locator("main canvas").first();
      await canvas.waitFor({ state: "visible", timeout: 15_000 });
      const box = await canvas.boundingBox();
      await page.mouse.move(box.x + 20, box.y + box.height / 2);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + 20 + i * 12, box.y + box.height / 2 + (i % 2 ? -14 : 14));
      await page.mouse.up();
      await page.waitForTimeout(400);
    }

    if (spec.steps) await spec.steps(page);

    if (spec.fillTextInputs) {
      const ti = page.locator('main input[type="text"], main input:not([type])');
      const n = Math.min(await ti.count(), 3);
      for (let i = 0; i < n; i++) await ti.nth(i).fill("DocTools").catch(() => {});
      await page.waitForTimeout(300);
    }

    if (spec.waitForReady) {
      await page.getByRole("button", { name: spec.waitForReady }).waitFor({ state: "visible", timeout: SETTLE });
    }

    // Some tools download straight from their action button, others show a
    // result panel with a Download control, so listen from the first click on.
    const downloadPromise = page.waitForEvent("download", { timeout: SETTLE }).catch(() => null);

    for (const re of spec.clicks || []) {
      // Prefer the primary tool panel. Broad labels such as /add page numbers/i
      // also match FAQ accordion buttons lower on the page, causing false
      // "no file was downloaded" failures when the audit clicked an FAQ.
      const inputPanel = page.locator('main section[aria-labelledby="ts-input"]');
      const primaryMatches = inputPanel.getByRole("button", { name: re });
      const btn = spec.resultAction
        ? page.locator("main").getByRole("button", { name: re }).first()
        : (await primaryMatches.count())
          ? primaryMatches.last()
          : page.getByRole("button", { name: re }).first();
      await btn.waitFor({ state: "visible", timeout: 20_000 }).catch(() => {});
      if (await btn.count().catch(() => 0)) {
        for (let i = 0; i < 12 && (await btn.isDisabled().catch(() => false)); i++) await page.waitForTimeout(500);
        await btn.click({ timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(1500);
      }
    }

    if (spec.waitForResult) {
      await page.getByText(spec.waitForResult, { exact: false }).first().waitFor({ state: "visible", timeout: SETTLE });
    }

    if (spec.resultDownload) {
      const resultDownload = page.getByRole("link", { name: spec.resultDownload }).first();
      await resultDownload.waitFor({ state: "visible", timeout: SETTLE });
      await resultDownload.click({ timeout: 8000 });
    }

    if (spec.waitForDownload) await page.locator("main a[download]").first().waitFor({ state: "visible", timeout: SETTLE });

    const dl = page.locator('main a[download]').or(page.getByRole("button", { name: /download|save/i })).first();
    if (await dl.count().catch(() => 0)) {
      await dl.click({ timeout: 8000 }).catch(() => {});
    } else {
      await page
        .getByRole("button", { name: /download|save/i })
        .first()
        .waitFor({ timeout: SETTLE })
        .then(() => page.getByRole("button", { name: /download|save/i }).first().click())
        .catch(() => {});
    }

    const download = await downloadPromise;
    assert(download, "no file was downloaded");
    const name = download.suggestedFilename();
    const file = path.join(OUT, `${spec.slug}-${name}`);
    await download.saveAs(file);
    const buf = readFileSync(file);
    res.file = `${name} (${buf.length}B)`;
    res.detail = (await spec.check(buf, name)) || "ok";
    res.status = "pass";
  } catch (e) {
    res.status = "fail";
    res.detail = String(e?.message || e).split("\n")[0].slice(0, 200);
  }
  res.errors = errors.slice(0, 2);
  await page.close();
  return res;
}

const queue = [...specs];
const currentViewport = MOBILE ? "mobile" : "desktop";
const previousResults = onlySlugs.length
  ? (() => {
      try {
        const report = JSON.parse(readFileSync("tests/reports/tool-output-audit.json", "utf8"));
        return Array.isArray(report.results)
          ? report.results
              .map((result) => ({ ...result, viewport: result.viewport || report.viewport || "desktop" }))
              .filter((result) => !(onlySlugs.includes(result.slug) && result.viewport === currentViewport))
          : [];
      } catch {
        return [];
      }
    })()
  : [];
const results = [];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined });
async function worker() {
  const context = await browser.newContext({
    viewport: MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 1800 },
    ...(MOBILE ? { isMobile: true, hasTouch: true } : {}),
    acceptDownloads: true,
  });
  while (queue.length) {
    const spec = queue.shift();
    const r = await runSpec(context, spec);
    results.push(r);
    process.stdout.write(r.status === "pass" ? "." : "x");
  }
  await context.close();
}
await Promise.all([...Array(WORKERS)].map(worker));
await browser.close();

const mergedResults = [...previousResults, ...results.map((result) => ({ ...result, viewport: currentViewport }))]
  .sort((a, b) => a.slug.localeCompare(b.slug) || a.viewport.localeCompare(b.viewport));
const passed = mergedResults.filter((r) => r.status === "pass");
const viewports = [...new Set(mergedResults.map((result) => result.viewport))];
mkdirSync("tests/reports", { recursive: true });
writeFileSync(
  "tests/reports/tool-output-audit.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), viewport: viewports.length > 1 ? "mixed" : currentViewport, total: mergedResults.length, passed: passed.length, results: mergedResults }, null, 2)
);

console.log(`\n\nOutput correctness: ${results.filter((r) => r.status === "pass").length}/${results.length} (${MOBILE ? "mobile" : "desktop"})`);
for (const r of results) console.log(`  ${r.status === "pass" ? "PASS" : "FAIL"} ${r.slug.padEnd(24)} ${r.detail}${r.file ? ` [${r.file}]` : ""}`);
console.log("\nreport: tests/reports/tool-output-audit.json");

// Generates the sample files used by the per-tool functional audit.
// Run: bun scripts/make-fixtures.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import * as XLSX from "xlsx";

const DIR = "tests/fixtures";
mkdirSync(DIR, { recursive: true });

// ---- PDF (3 pages, real text) ----
const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.Helvetica);
for (let i = 1; i <= 3; i++) {
  const page = pdf.addPage([595, 842]);
  page.drawText(`DocTools sample page ${i}`, { x: 60, y: 760, size: 22, font });
  page.drawText("The quick brown fox jumps over the lazy dog.", { x: 60, y: 720, size: 12, font });
}
writeFileSync(`${DIR}/sample.pdf`, await pdf.save());

// ---- Scanned page for OCR output tests (image only, no embedded text) ----
const scanned = await PDFDocument.create();
const scanImage = await scanned.embedPng(readFileSync(`${DIR}/ocr-scan.png`));
const scanPage = scanned.addPage([612, 816]);
scanPage.drawImage(scanImage, { x: 0, y: 0, width: 612, height: 816 });
const rotatedScanPage = scanned.addPage([816, 612]);
rotatedScanPage.drawImage(scanImage, { x: 816, y: 0, width: 612, height: 816, rotate: degrees(90) });
rotatedScanPage.setRotation(degrees(90));
writeFileSync(`${DIR}/ocr-scan.pdf`, await scanned.save());

// ---- PNG (8x8 solid, hand-built so no image deps are needed) ----
import { deflateSync } from "node:zlib";
function png(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      raw[row + 1 + x * 3] = rgb[0];
      raw[row + 2 + x * 3] = rgb[1];
      raw[row + 3 + x * 3] = rgb[2];
    }
  }
  const crcTable = [...Array(256)].map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
writeFileSync(`${DIR}/sample.png`, png(64, 48, [60, 110, 200]));

// ---- JPEG (via a tiny baseline encoder from a PNG-free path) ----
// A real 64x48 baseline JPEG (the old 1x1 stub failed to decode in browsers).
const jpegBase64 =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDgqKKK/o0/KgooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKAP//Z";
writeFileSync(`${DIR}/sample.jpg`, Buffer.from(jpegBase64, "base64"));

// ---- Text / CSV / JSON / XML / spreadsheet ----
writeFileSync(
  `${DIR}/sample.txt`,
  "DocTools sample text.\nThe quick brown fox jumps over the lazy dog.\nThe quick brown fox jumps over the lazy dog.\nSecond unique line here.\n"
);
writeFileSync(`${DIR}/sample.csv`, "name,qty,price\nWidget,2,9.99\nGadget,5,24.50\nWidget,2,9.99\n");
writeFileSync(`${DIR}/sample.json`, JSON.stringify({ name: "DocTools", tools: 381, tags: ["pdf", "image"] }, null, 2));
writeFileSync(`${DIR}/sample.xml`, "<root><tool id=\"1\">Merge PDF</tool><tool id=\"2\">Split PDF</tool></root>\n");

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["name", "qty"], ["Widget", 2], ["Gadget", 5]]), "Sheet1");
XLSX.writeFile(wb, `${DIR}/sample.xlsx`);

console.log("fixtures written to", DIR);

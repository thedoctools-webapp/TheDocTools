import { PDFDocument, StandardFonts } from "pdf-lib";
import { writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export async function makeSamplePdf(pageCount = 3, name = "sample.pdf"): Promise<string> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i++) {
    const page = doc.addPage([300, 400]);
    page.drawText(`Page ${i + 1}`, { x: 50, y: 200, size: 24, font });
  }
  const bytes = await doc.save();
  const dir = path.join(tmpdir(), "doctools-e2e");
  await mkdir(dir, { recursive: true });
  const filePath = path.join(dir, name);
  await writeFile(filePath, bytes);
  return filePath;
}

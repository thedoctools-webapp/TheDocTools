import { PDFDocument } from "pdf-lib";
import { run } from "/dev-server/src/tools/add-page-numbers/engine";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
const src = await PDFDocument.create();
src.addPage([595, 842]); const p2 = src.addPage([842, 595]); 
const p3 = src.addPage([600, 800]); p3.setCropBox(50, 100, 400, 500);
const bytes = await src.save();
const ctx = { onProgress(){}, signal: new AbortController().signal, logger: console } as any;
for (const position of ["bottom-center","top-right","bottom-left"] as const) {
  const r: any = await run([{ name: "a.pdf", bytes }], { position, format: "n-of-total" }, ctx);
  const doc = await pdfjs.getDocument({ data: new Uint8Array(r.data) }).promise;
  for (let i = 1; i <= doc.numPages; i++) {
    const pg = await doc.getPage(i); const vp = pg.view;
    const tc = await pg.getTextContent();
    tc.items.forEach((it: any) => console.log(position, "page", i, "view", vp.join(","), JSON.stringify(it.str), "x", it.transform[4].toFixed(1), "y", it.transform[5].toFixed(1), "w", it.width.toFixed(1)));
  }
}

// Browser side of Word to JPG and Word to PNG: lays the cleaned HTML out at the chosen width and draws it.
import { DocumentTooLong, renderDocumentToCanvas } from "@/lib/documentPicture";
import { assertSavedAs } from "@/lib/pictureExport";

export async function drawDocument(html: string, width: number, mime: "image/png" | "image/jpeg", quality: number) {
  let canvas: HTMLCanvasElement;
  try { canvas = await renderDocumentToCanvas(html, width); }
  catch (e) {
    if (e instanceof DocumentTooLong) { const tooLong = new Error(e.message); tooLong.name = "DocumentTooLong"; throw tooLong; }
    throw e;
  }
  const blob = assertSavedAs(await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality)), mime);
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
}

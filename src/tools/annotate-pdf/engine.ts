// Annotate PDF: adds a real comment (a sticky note any PDF reader lists, opens and can delete) to chosen pages.
// The comment text is stored as text, not drawn, so any language and emoji are kept.
import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { hexToRgb } from "../add-background-pdf/engine";
import { viewerPointToPdf, visualSize, type Box } from "../shared/pageGeometry";
import { cornerSpot, countOf, invalid, isFailure, openForChange, pickPages, type Corner, type PageChoice } from "../shared/pdfNotes";

export interface AnnotateOptions extends PageChoice {
  text: string;
  /** Shown by readers as the comment's author; may be empty. */
  author: string;
  corner: Corner;
  /** #rrggbb, the colour of the note icon. */
  color: string;
}

export const MAX_COMMENT_CHARACTERS = 5000;
export const MAX_AUTHOR_CHARACTERS = 100;
export const ICON = 20;
// Wide enough that a reader which turns the icon with the page still shows all of it.
const MARGIN = 24;

/** Pure: the note icon as PDF drawing code in a 20 x 20 box (speech bubble with three lines). */
export function iconDrawing(color: [number, number, number]): string {
  const [r, g, b] = color.map((v) => Number(v.toFixed(3)));
  return [
    "q", `${r} ${g} ${b} rg`, "0.2 0.2 0.2 RG", "1 w", "1 j",
    "1.5 6 m 1.5 18.5 l 18.5 18.5 l 18.5 6 l 10 6 l 5.5 1.5 l 5.5 6 l h B",
    "0.9 w", "4.5 15 m 15.5 15 l S", "4.5 12.2 m 15.5 12.2 l S", "4.5 9.4 m 11.5 9.4 l S", "Q",
  ].join("\n");
}

/**
 * Pure: the note's box in the stored page's space. Readers draw a note icon upright and at one size whatever the page's
 * turn, hanging it from the box's stored upper-left corner, so that corner is put where the viewer shows the icon's top left.
 */
export function noteRect(box: Box, rotation: number, x: number, y: number): [number, number, number, number] {
  const at = viewerPointToPdf(box, rotation, x, y + ICON);
  return [at.x, at.y - ICON, at.x + ICON, at.y];
}

export async function run(input: FileInput[], o: AnnotateOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return invalid("Add one PDF file.");
  const [file] = input;
  const text = o.text.replace(/\r\n?/g, "\n").trim();
  if (!text) return invalid("Type the comment to add.");
  const length = [...text].length;
  if (length > MAX_COMMENT_CHARACTERS) return invalid(`The comment has ${length.toLocaleString("en-US")} characters. The limit is ${MAX_COMMENT_CHARACTERS.toLocaleString("en-US")}.`);
  const author = o.author.trim();
  if ([...author].length > MAX_AUTHOR_CHARACTERS) return invalid(`The name is longer than ${MAX_AUTHOR_CHARACTERS} characters.`);
  const color = hexToRgb(o.color);
  if (!color) return invalid("Pick a colour for the note icon.");
  try {
    const lib = await import("pdf-lib");
    const { PDFHexString, PDFName, PDFString } = lib;
    throwIfAborted(ctx.signal);
    ctx.onProgress(10, `Reading ${file.name}`);
    const doc = await openForChange(file, lib, "Adding a comment");
    if (isFailure(doc)) return doc;
    const pages = doc.getPages();
    const targets = pickPages(o, pages.length);
    if (typeof targets === "string") return invalid(targets);
    for (const i of targets) {
      const seen = visualSize(pages[i].getCropBox(), pages[i].getRotation().angle);
      if (seen.width < ICON + 2 * MARGIN || seen.height < ICON + 2 * MARGIN) return invalid(`Page ${i + 1} is too small for a note icon (${Math.round(seen.width)} x ${Math.round(seen.height)} points).`);
    }
    const cx = doc.context;
    const now = PDFString.fromDate(new Date());
    const drawing = iconDrawing(color);
    const icon = cx.register(cx.flateStream(drawing, { Type: "XObject", Subtype: "Form", BBox: [0, 0, ICON, ICON] }));
    targets.forEach((i, n) => {
      throwIfAborted(ctx.signal);
      const page = pages[i];
      const box = page.getCropBox();
      const rotation = page.getRotation().angle;
      const spot = cornerSpot(box, rotation, o.corner, ICON, ICON, MARGIN);
      const rect = noteRect(box, rotation, spot.x, spot.y);
      const note = cx.obj({ Type: "Annot", Subtype: "Text", Rect: rect, C: [...color], F: 28, Name: "Comment", Open: false, M: now, P: page.ref, AP: { N: icon } });
      note.set(PDFName.of("Contents"), PDFHexString.fromText(text));
      if (author) note.set(PDFName.of("T"), PDFHexString.fromText(author));
      note.set(PDFName.of("NM"), PDFString.of(`doctools-note-${i + 1}-${n + 1}`));
      page.node.addAnnot(cx.register(note));
      if (n % 50 === 0) ctx.onProgress(15 + Math.round((n / targets.length) * 65), `Page ${i + 1}`);
    });
    throwIfAborted(ctx.signal);
    ctx.onProgress(85, "Saving PDF");
    const data = await doc.save();
    ctx.onProgress(100, "Done");
    const name = `annotated_${file.name}`;
    return {
      ok: true, data, files: [{ name, data }],
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: targets.length, note: `Comment added to ${countOf(targets.length, "page")} of ${pages.length}. It opens from the note icon and appears in the reader's comment list.` },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("annotate-pdf failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The comment could not be added. Please try again." } };
  }
}

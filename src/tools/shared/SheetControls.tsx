// Settings shared by the tools that write text onto PDF pages: paper, margins, text size and what to do with
// characters the fonts cannot draw.
import { ChoiceRow, NumberField } from "./TextOptionControls";
import type { SheetOptions } from "./textPdf";

/** `documentPaper` adds "Same as the document" for tools whose source file stores a page size and margins. */
export function SheetControls<O extends SheetOptions>({ o, set, id, documentPaper = false }: { o: O; set: (o: O) => void; id: string; documentPaper?: boolean }) {
  const paper: Array<[SheetOptions["paper"], string]> = [...(documentPaper ? [["document", "Same as the document"] as [SheetOptions["paper"], string]] : []), ["a4", "A4"], ["letter", "US Letter"]];
  return (
    <>
      <ChoiceRow label="Paper" value={o.paper} choices={paper} onChange={(value) => set({ ...o, paper: value })} />
      {o.paper === "document"
        ? <p className="text-sm text-muted-foreground">The page size and margins stored in the document are used.</p>
        : <ChoiceRow label="Margins" value={o.margin} choices={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]} onChange={(margin) => set({ ...o, margin })} />}
      <NumberField id={`${id}-size`} label="Text size in points (8 to 16)" value={o.size} min={8} max={16} onChange={(size) => set({ ...o, size })} />
      <ChoiceRow label="Characters the font lacks" value={o.missing} choices={[["refuse", "Stop and name them"], ["mark", "Print a ? in their place"]]} onChange={(missing) => set({ ...o, missing })} />
      <p className="text-sm text-muted-foreground">The PDF fonts hold Latin, Greek and Cyrillic letters, numbers and common symbols. Arabic, Hebrew, Indian, Chinese, Japanese and Korean writing and emoji cannot be drawn.</p>
    </>
  );
}

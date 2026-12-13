// Settings shared by the tools that write text onto PDF pages: paper, margins, text size and what to do with
// characters the built-in font cannot draw.
import { ChoiceRow, NumberField } from "./TextOptionControls";
import type { SheetOptions } from "./textPdf";

export function SheetControls<O extends SheetOptions>({ o, set, id }: { o: O; set: (o: O) => void; id: string }) {
  return (
    <>
      <ChoiceRow label="Paper" value={o.paper} choices={[["a4", "A4"], ["letter", "US Letter"]]} onChange={(paper) => set({ ...o, paper })} />
      <ChoiceRow label="Margins" value={o.margin} choices={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]} onChange={(margin) => set({ ...o, margin })} />
      <NumberField id={`${id}-size`} label="Text size in points (8 to 16)" value={o.size} min={8} max={16} onChange={(size) => set({ ...o, size })} />
      <ChoiceRow label="Characters the font lacks" value={o.missing} choices={[["refuse", "Stop and name them"], ["mark", "Print a ? in their place"]]} onChange={(missing) => set({ ...o, missing })} />
      <p className="text-sm text-muted-foreground">The PDF font holds Latin letters, numbers and common punctuation. Other alphabets and emoji cannot be drawn.</p>
    </>
  );
}

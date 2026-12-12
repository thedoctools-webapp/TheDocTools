// Settings shared by tools that add something to chosen pages of a PDF: which pages, which corner, which colour.
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceRow } from "./TextOptionControls";
import { CORNERS, type Corner, type PageChoice } from "./pdfNotes";

export interface Swatch { hex: string; label: string }

export function PagesChoice<O extends PageChoice>({ o, set, id }: { o: O; set: (o: O) => void; id: string }) {
  const some = o.pages === "some";
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">Pages</legend>
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="min-h-11" aria-pressed={!some} variant={!some ? "default" : "outline"} onClick={() => set({ ...o, pages: "all" })}>All pages</Button>
        <Button type="button" className="min-h-11" aria-pressed={some} variant={some ? "default" : "outline"} onClick={() => set({ ...o, pages: "some" })}>Some pages</Button>
      </div>
      {some && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-range`}>Page numbers</Label>
          <Input id={`${id}-range`} className="min-h-11 max-w-xs" inputMode="text" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
        </div>
      )}
    </fieldset>
  );
}

export function CornerChoice({ value, onChange }: { value: Corner; onChange: (corner: Corner) => void }) {
  return <ChoiceRow label="Corner of the page" value={value} choices={CORNERS} onChange={onChange} />;
}

/** Colours offered here are written into the user's PDF; they are not app theme colours. */
export function SwatchRow({ id, label, value, swatches, onChange }: { id: string; label: string; value: string; swatches: Swatch[]; onChange: (hex: string) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {swatches.map((s) => (
          <button key={s.hex} type="button" aria-label={s.label} title={s.label} aria-pressed={value === s.hex} onClick={() => onChange(s.hex)}
            className="h-11 w-11 rounded-md border-2 border-border aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-ring" style={{ backgroundColor: s.hex }} />
        ))}
        <Label htmlFor={`${id}-custom`} className="flex min-h-11 items-center gap-2">
          <Input id={`${id}-custom`} type="color" className="h-11 w-14 cursor-pointer p-1" value={value} onChange={(e) => onChange(e.target.value)} />
          Custom
        </Label>
      </div>
    </fieldset>
  );
}

/** A labelled box for longer typed text with a character count against its limit. */
export function LongText({ id, label, value, limit, rows = 5, onChange, hint }: { id: string; label: string; value: string; limit: number; rows?: number; onChange: (value: string) => void; hint?: string }) {
  const count = [...value].length;
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} rows={rows} className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={value} onChange={(e) => onChange(e.target.value)} />
      <p className={`text-xs ${count > limit ? "text-destructive" : "text-muted-foreground"}`}>{count.toLocaleString("en-US")} of {limit.toLocaleString("en-US")} characters{hint ? `. ${hint}` : ""}</p>
    </div>
  );
}

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MarkOptions } from "./markText";

export interface Swatch { hex: string; label: string }

/** Options shared by Highlight, Underline and Strikethrough. Swatch colours are written into the user's PDF. */
export function MarkOptionsPanel({ o, set, swatches, idPrefix }: { o: MarkOptions; set: (o: MarkOptions) => void; swatches: Swatch[]; idPrefix: string }) {
  const some = o.pages === "some";
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-query`}>Words to find</Label>
        <Input id={`${idPrefix}-query`} className="min-h-11" value={o.query} maxLength={200} placeholder="For example total amount"
          onChange={(e) => set({ ...o, query: e.target.value })} />
        <p className="text-sm text-muted-foreground">Every place these words appear gets marked.</p>
      </div>
      <div className="space-y-1">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor={`${idPrefix}-case`}>Match case</Label>
          <Switch id={`${idPrefix}-case`} checked={o.matchCase} onCheckedChange={(v) => set({ ...o, matchCase: v })} />
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor={`${idPrefix}-word`}>Whole words only</Label>
          <Switch id={`${idPrefix}-word`} checked={o.wholeWord} onCheckedChange={(v) => set({ ...o, wholeWord: v })} />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Colour</legend>
        <div className="flex flex-wrap items-center gap-2">
          {swatches.map((s) => (
            <button key={s.hex} type="button" aria-label={s.label} title={s.label} aria-pressed={o.color === s.hex}
              onClick={() => set({ ...o, color: s.hex })}
              className="h-11 w-11 rounded-md border-2 border-border aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-ring"
              style={{ backgroundColor: s.hex }} />
          ))}
          <Label htmlFor={`${idPrefix}-custom`} className="flex min-h-11 items-center gap-2">
            <Input id={`${idPrefix}-custom`} type="color" className="h-11 w-14 cursor-pointer p-1" value={o.color} onChange={(e) => set({ ...o, color: e.target.value })} />
            Custom
          </Label>
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Pages</legend>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" aria-pressed={!some} variant={!some ? "default" : "outline"} onClick={() => set({ ...o, pages: "all" })}>All pages</Button>
          <Button type="button" className="min-h-11" aria-pressed={some} variant={some ? "default" : "outline"} onClick={() => set({ ...o, pages: "some" })}>Some pages</Button>
        </div>
        {some && (
          <div className="space-y-1">
            <Label htmlFor={`${idPrefix}-range`}>Page numbers</Label>
            <Input id={`${idPrefix}-range`} className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
          </div>
        )}
      </fieldset>
      <p className="text-sm text-muted-foreground">Marks are added as comments, so you can remove them later in any PDF reader. Scanned pages need OCR PDF first.</p>
    </div>
  );
}

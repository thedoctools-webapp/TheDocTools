import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import type { RenderPagesOptions } from "./renderPages";

type Set = (o: RenderPagesOptions) => void;

function Choice<T extends string | number>({ legend, items, value, onPick }: { legend: string; items: { v: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <Button key={String(it.v)} type="button" className="min-h-11" aria-pressed={value === it.v} variant={value === it.v ? "default" : "outline"} onClick={() => onPick(it.v)}>{it.label}</Button>
        ))}
      </div>
    </fieldset>
  );
}

const DPI = [{ v: 72, label: "Screen (72 dpi)" }, { v: 150, label: "Sharp (150 dpi)" }, { v: 300, label: "Print (300 dpi)" }];
const WIDTH = [{ v: 128, label: "Small (128 px)" }, { v: 256, label: "Medium (256 px)" }, { v: 512, label: "Large (512 px)" }];

function Quality({ o, set }: { o: RenderPagesOptions; set: Set }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="rp-q">Quality</Label>
        <span className="text-sm text-muted-foreground">{Math.round(o.quality * 100)}%</span>
      </div>
      <Slider id="rp-q" aria-label="JPG quality" min={50} max={100} step={5} value={[Math.round(o.quality * 100)]} onValueChange={([v]) => set({ ...o, quality: v / 100 })} />
      <p className="text-sm text-muted-foreground">Lower quality makes smaller files.</p>
    </div>
  );
}

/** mode: "page" picks sharpness in dpi; "thumb" picks a fixed width and lets the visitor choose JPG or PNG; "batch" is for several PDFs at once. */
export default function RenderOptionsPanel({ o, set, mode }: { o: RenderPagesOptions; set: Set; mode: "page" | "thumb" | "batch" }) {
  if (mode === "batch") {
    // One typed page list cannot suit PDFs of different lengths, so a batch offers every page or the first of each.
    return (
      <div className="space-y-4">
        <Choice legend="Pages of each PDF" items={[{ v: "all" as const, label: "All pages" }, { v: "some" as const, label: "First page only" }]} value={o.pages} onPick={(v) => set({ ...o, pages: v, range: v === "some" ? "1" : "" })} />
        <Choice legend="Picture type" items={[{ v: "jpg" as const, label: "JPG" }, { v: "png" as const, label: "PNG" }]} value={o.format} onPick={(v) => set({ ...o, format: v })} />
        <Choice legend="Sharpness" items={DPI} value={o.dpi} onPick={(v) => set({ ...o, dpi: v })} />
        {o.format === "jpg" && <Quality o={o} set={set} />}
        <p className="text-sm text-muted-foreground">Each picture is named after its PDF and page number. Filled-in form answers and comments are included, as a PDF reader shows them.</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <Choice legend="Pages" items={[{ v: "all" as const, label: "All pages" }, { v: "some" as const, label: "Some pages" }]} value={o.pages} onPick={(v) => set({ ...o, pages: v })} />
      {o.pages === "some" && (
        <div className="space-y-1">
          <Label htmlFor="rp-range">Page numbers</Label>
          <Input id="rp-range" className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
        </div>
      )}
      {mode === "page"
        ? <Choice legend="Sharpness" items={DPI} value={o.dpi} onPick={(v) => set({ ...o, dpi: v })} />
        : <Choice legend="Width" items={WIDTH} value={o.width ?? 256} onPick={(v) => set({ ...o, width: v })} />}
      {mode === "thumb" && (
        <Choice legend="Picture type" items={[{ v: "jpg" as const, label: "JPG" }, { v: "png" as const, label: "PNG" }]} value={o.format} onPick={(v) => set({ ...o, format: v })} />
      )}
      {o.format === "jpg" && <Quality o={o} set={set} />}
      <p className="text-sm text-muted-foreground">Filled-in form answers and comments are included, as a PDF reader shows them.</p>
    </div>
  );
}

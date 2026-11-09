import { ImagePlus } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import config from "./tool.config";
import type { AddImageOptions, ImagePosition } from "./engine";

const GRID: { v: ImagePosition; label: string }[] = [
  { v: "top-left", label: "Top left" }, { v: "top-center", label: "Top middle" }, { v: "top-right", label: "Top right" },
  { v: "middle-left", label: "Middle left" }, { v: "middle-center", label: "Centre" }, { v: "middle-right", label: "Middle right" },
  { v: "bottom-left", label: "Bottom left" }, { v: "bottom-center", label: "Bottom middle" }, { v: "bottom-right", label: "Bottom right" },
];
const PAGES: { v: AddImageOptions["pages"]; label: string }[] = [
  { v: "first", label: "First page" }, { v: "all", label: "All pages" }, { v: "some", label: "Some pages" },
];

function Options({ o, set }: { o: AddImageOptions; set: (o: AddImageOptions) => void }) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Where on the page</legend>
        <div className="grid w-max grid-cols-3 gap-2">
          {GRID.map((g) => (
            <button key={g.v} type="button" aria-label={g.label} title={g.label} aria-pressed={o.position === g.v}
              onClick={() => set({ ...o, position: g.v })}
              className="h-11 w-11 rounded-md border-2 border-border bg-muted/30 aria-pressed:border-primary aria-pressed:bg-primary/20 aria-pressed:ring-2 aria-pressed:ring-ring" />
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="img-size">Width: {o.sizePct}% of the page</Label>
        <Slider id="img-size" min={5} max={100} step={5} value={[o.sizePct]} onValueChange={([v]) => set({ ...o, sizePct: v })} aria-label="Picture width" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="img-opacity">Opacity: {Math.round(o.opacity * 100)}%</Label>
        <Slider id="img-opacity" min={10} max={100} step={10} value={[Math.round(o.opacity * 100)]} onValueChange={([v]) => set({ ...o, opacity: v / 100 })} aria-label="Opacity" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="img-margin">Space from edge (mm)</Label>
        <Input id="img-margin" className="min-h-11 w-28" inputMode="numeric" value={String(o.marginMm)}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 3); set({ ...o, marginMm: v ? Number(v) : 0 }); }} />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Pages</legend>
        <div className="flex flex-wrap gap-2">
          {PAGES.map((p) => (
            <Button key={p.v} type="button" className="min-h-11" aria-pressed={o.pages === p.v} variant={o.pages === p.v ? "default" : "outline"}
              onClick={() => set({ ...o, pages: p.v })}>{p.label}</Button>
          ))}
        </div>
        {o.pages === "some" && (
          <div className="space-y-1">
            <Label htmlFor="img-range">Page numbers</Label>
            <Input id="img-range" className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
          </div>
        )}
      </fieldset>
    </div>
  );
}

const AddImageToPdfTool = () => (
  <ToolShell<AddImageOptions>
    config={config}
    icon={ImagePlus}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ position: "bottom-right", sizePct: 25, marginMm: 10, opacity: 1, pages: "first" }}
    reorderable={false}
    actionLabel={() => "Add picture"}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddImageToPdfTool;

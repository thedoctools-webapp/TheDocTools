import { Layers } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import type { BackgroundOptions } from "./engine";

// Swatches are colours written into the user's PDF, not app theme colours.
const SWATCHES = [
  { hex: "#fff8e7", label: "Cream" },
  { hex: "#eef4ff", label: "Pale blue" },
  { hex: "#eefaf0", label: "Pale green" },
  { hex: "#f3f3f3", label: "Light grey" },
  { hex: "#fff3c4", label: "Yellow" },
];

function Options({ o, set }: { o: BackgroundOptions; set: (o: BackgroundOptions) => void }) {
  const some = o.pages === "some";
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Colour</legend>
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((s) => (
            <button key={s.hex} type="button" aria-label={s.label} aria-pressed={o.color === s.hex} title={s.label}
              onClick={() => set({ ...o, color: s.hex })}
              className="h-11 w-11 rounded-md border-2 border-border aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-ring"
              style={{ backgroundColor: s.hex }} />
          ))}
          <Label htmlFor="bg-custom" className="flex min-h-11 items-center gap-2">
            <Input id="bg-custom" type="color" className="h-11 w-14 cursor-pointer p-1" value={o.color} onChange={(e) => set({ ...o, color: e.target.value })} />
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
            <Label htmlFor="bg-range">Page numbers</Label>
            <Input id="bg-range" className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
          </div>
        )}
      </fieldset>
      <p className="text-sm text-muted-foreground">The colour goes behind your text and pictures. Scanned pages cover it with their own white.</p>
    </div>
  );
}

const AddBackgroundPdfTool = () => (
  <ToolShell<BackgroundOptions>
    config={config}
    icon={Layers}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ color: "#fff8e7", pages: "all", range: "" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Add background to ${n} PDFs` : "Add background")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddBackgroundPdfTool;

import { useId } from "react";
import { Crop } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import type { CropOptions } from "./engine";

const SIDES: (keyof CropOptions)[] = ["top", "right", "bottom", "left"];
const PRESETS = [0, 5, 10, 20];

function Options({ o, set }: { o: CropOptions; set: (o: CropOptions) => void }) {
  const base = useId();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {SIDES.map((k) => (
          <div key={k} className="space-y-1">
            <Label htmlFor={`${base}-${k}`} className="capitalize">{k} (mm)</Label>
            <Input id={`${base}-${k}`} className="min-h-11" type="number" inputMode="decimal" min={0} step={1}
              value={Number.isNaN(o[k]) ? "" : o[k]} onChange={(e) => set({ ...o, [k]: e.target.valueAsNumber })} />
          </div>
        ))}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Same on all sides</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((n) => {
            const on = SIDES.every((k) => o[k] === n);
            return (
              <Button key={n} type="button" className="min-h-11" variant={on ? "default" : "outline"} aria-pressed={on}
                onClick={() => set({ top: n, right: n, bottom: n, left: n })}>{n} mm</Button>
            );
          })}
        </div>
      </fieldset>
      <p className="text-xs text-muted-foreground">Trimmed edges are hidden, not deleted. To remove private details, use Redact PDF.</p>
    </div>
  );
}

const CropPdfTool = () => (
  <ToolShell<CropOptions>
    config={config}
    icon={Crop}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ top: 10, right: 10, bottom: 10, left: 10 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Crop ${n} PDFs` : "Crop PDF")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default CropPdfTool;

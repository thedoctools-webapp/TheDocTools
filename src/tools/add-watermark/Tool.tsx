import { useId } from "react";
import { Droplets } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import config from "./tool.config";
import type { WatermarkAngle, WatermarkOptions } from "./engine";

const ANGLES: { value: WatermarkAngle; label: string }[] = [
  { value: 45, label: "Diagonal up" },
  { value: 0, label: "Straight across" },
  { value: -45, label: "Diagonal down" },
];

function Options({ o, set }: { o: WatermarkOptions; set: (o: WatermarkOptions) => void }) {
  const textId = useId();
  const sizeId = useId();
  const opacityId = useId();
  const angle = o.angle ?? 45;
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Label htmlFor={textId}>Watermark text</Label>
        <Input id={textId} className="min-h-11" maxLength={80} value={o.text} placeholder="For example CONFIDENTIAL"
          onChange={(e) => set({ ...o, text: e.target.value })} />
      </div>
      <div className="space-y-2">
        <div className="flex justify-between text-sm"><Label id={sizeId}>Text size</Label><span className="text-muted-foreground">{o.fontSize} pt</span></div>
        <Slider aria-labelledby={sizeId} value={[o.fontSize]} min={12} max={120} step={4} onValueChange={(v) => set({ ...o, fontSize: v[0] })} />
      </div>
      <div className="space-y-2">
        <div className="flex justify-between text-sm"><Label id={opacityId}>How solid</Label><span className="text-muted-foreground">{o.opacity}%</span></div>
        <Slider aria-labelledby={opacityId} value={[o.opacity]} min={5} max={100} step={5} onValueChange={(v) => set({ ...o, opacity: v[0] })} />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Direction</legend>
        <div className="flex flex-wrap gap-2">
          {ANGLES.map((a) => (
            <Button key={a.value} type="button" className="min-h-11" aria-pressed={angle === a.value}
              variant={angle === a.value ? "default" : "outline"} onClick={() => set({ ...o, angle: a.value })}>
              {a.label}
            </Button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

const AddWatermarkTool = () => (
  <ToolShell<WatermarkOptions>
    config={config}
    icon={Droplets}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ text: "CONFIDENTIAL", fontSize: 48, opacity: 30, angle: 45 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Watermark ${n} PDFs` : "Add watermark")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddWatermarkTool;

import { useId } from "react";
import { BookOpen } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import type { Align, HeaderFooterOptions } from "./engine";

const ALIGNS: { v: Align; label: string }[] = [
  { v: "left", label: "Left" }, { v: "center", label: "Centre" }, { v: "right", label: "Right" },
];

function Options({ o, set }: { o: HeaderFooterOptions; set: (o: HeaderFooterOptions) => void }) {
  const hId = useId();
  const fId = useId();
  const sizeId = useId();
  const tipId = useId();
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Label htmlFor={hId}>Header (top of page)</Label>
        <Input id={hId} className="min-h-11" maxLength={200} value={o.header} placeholder="For example Acme Ltd | Confidential"
          aria-describedby={tipId} onChange={(e) => set({ ...o, header: e.target.value })} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={fId}>Footer (bottom of page)</Label>
        <Input id={fId} className="min-h-11" maxLength={200} value={o.footer} placeholder="For example Page {page} of {total}"
          aria-describedby={tipId} onChange={(e) => set({ ...o, footer: e.target.value })} />
        <p id={tipId} className="text-xs text-muted-foreground">Type {"{page}"} for the page number and {"{total}"} for the page count.</p>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Line up</legend>
        <div className="flex flex-wrap gap-2">
          {ALIGNS.map((a) => (
            <Button key={a.v} type="button" className="min-h-11" variant={o.align === a.v ? "default" : "outline"} aria-pressed={o.align === a.v}
              onClick={() => set({ ...o, align: a.v })}>{a.label}</Button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <div className="flex justify-between text-sm"><Label id={sizeId}>Text size</Label><span className="text-muted-foreground">{o.fontSize} pt</span></div>
        <Slider aria-labelledby={sizeId} value={[o.fontSize]} min={6} max={24} step={1} onValueChange={(v) => set({ ...o, fontSize: v[0] })} />
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
        Skip the first page (cover)
        <Switch checked={o.skipFirst} onCheckedChange={(v) => set({ ...o, skipFirst: v })} aria-label="Skip the first page" />
      </label>
    </div>
  );
}

const AddHeaderFooterTool = () => (
  <ToolShell<HeaderFooterOptions>
    config={config}
    icon={BookOpen}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ header: "", footer: "Page {page} of {total}", align: "center", fontSize: 10, skipFirst: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Add to ${n} PDFs` : "Add header and footer")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddHeaderFooterTool;

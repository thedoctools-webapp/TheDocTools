import { Images } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import type { ExtractImagesOptions } from "./engine";

const SIZES: { v: number; label: string }[] = [
  { v: 0, label: "All sizes" },
  { v: 24, label: "Skip tiny (under 24 px)" },
  { v: 100, label: "Only large (100 px and up)" },
];
const PAGES: { v: ExtractImagesOptions["pages"]; label: string }[] = [
  { v: "all", label: "All pages" },
  { v: "some", label: "Some pages" },
];

function Options({ o, set }: { o: ExtractImagesOptions; set: (o: ExtractImagesOptions) => void }) {
  return (
    <div className="space-y-4">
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
            <Label htmlFor="xi-range">Page numbers</Label>
            <Input id="xi-range" className="min-h-11" placeholder="For example 1-3, 5" value={o.range ?? ""} onChange={(e) => set({ ...o, range: e.target.value })} />
          </div>
        )}
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Picture size</legend>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <Button key={s.v} type="button" className="min-h-11" aria-pressed={o.minPx === s.v} variant={o.minPx === s.v ? "default" : "outline"}
              onClick={() => set({ ...o, minPx: s.v })}>{s.label}</Button>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-muted-foreground">JPG photos are copied exactly as stored. Other pictures are saved as PNG.</p>
    </div>
  );
}

const ExtractImagesPdfTool = () => (
  <ToolShell<ExtractImagesOptions>
    config={config}
    icon={Images}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", minPx: 24 }}
    reorderable={false}
    actionLabel={() => "Extract pictures"}
    renderOptions={(options, setOptions) => <Options o={options} set={setOptions} />}
  />
);

export default ExtractImagesPdfTool;

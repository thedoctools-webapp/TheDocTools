import { Scissors } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { MAX_MB, MIN_MB, type SplitBySizeOptions } from "./engine";

const PRESETS = [2, 5, 10, 20];

function Options({ o, set, file }: { o: SplitBySizeOptions; set: (o: SplitBySizeOptions) => void; file?: File }) {
  const mb = file ? file.size / 1048576 : 0;
  const parts = mb && o.maxMb > 0 ? Math.ceil(mb / o.maxMb) : 0;
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Largest size per part</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button key={p} type="button" className="min-h-11" aria-pressed={o.maxMb === p}
              variant={o.maxMb === p ? "default" : "outline"} onClick={() => set({ maxMb: p })}>
              {p} MB
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="split-size-mb">Or type a size in MB</Label>
        <Input id="split-size-mb" type="number" inputMode="decimal" className="min-h-11 max-w-40" min={MIN_MB} max={MAX_MB} step={0.1}
          value={Number.isFinite(o.maxMb) ? o.maxMb : ""} onChange={(e) => set({ maxMb: e.target.value === "" ? NaN : Number(e.target.value) })} />
      </div>
      {parts > 1 && <p className="text-sm text-muted-foreground">This {mb.toFixed(1)} MB file will make about {parts} parts or a few more. Pages are never cut in half.</p>}
    </div>
  );
}

const SplitPdfBySizeTool = () => (
  <ToolShell<SplitBySizeOptions>
    config={config}
    icon={Scissors}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ maxMb: 10 }}
    reorderable={false}
    actionLabel={() => "Split by size"}
    renderOptions={(o, set, files) => <Options o={o} set={set} file={files[0]} />}
  />
);

export default SplitPdfBySizeTool;

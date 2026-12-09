import { Repeat } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_DENSITY_OPTIONS, type DensityOptions } from "./engine";

const toNumber = (value: string) => (value === "" ? Number.NaN : Number(value));
const shown = (value: number) => (Number.isFinite(value) ? value : "");

export default function KeywordDensityAnalyzerTool() {
  return (
    <TextToolShell<DensityOptions>
      config={config}
      icon={Repeat}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_DENSITY_OPTIONS}
      actionLabel="Analyze keyword density"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-3">
          <div className="space-y-1">
            <Label htmlFor="density-top">Number of keywords (1 to 100)</Label>
            <Input id="density-top" type="number" inputMode="numeric" min={1} max={100} step={1} className="h-11 w-28" value={shown(options.top)} onChange={(event) => setOptions({ ...options, top: toNumber(event.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="density-min">Shortest word in letters (1 to 20)</Label>
            <Input id="density-min" type="number" inputMode="numeric" min={1} max={20} step={1} className="h-11 w-28" value={shown(options.minLength)} onChange={(event) => setOptions({ ...options, minLength: toNumber(event.target.value) })} />
          </div>
        </div>
      )}
      specs={{ input: "Text", output: "Keyword density list", maxSize: "1 MB" }}
    />
  );
}

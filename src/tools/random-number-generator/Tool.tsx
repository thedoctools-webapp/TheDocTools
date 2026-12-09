import { Hash } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { MAX_NUMBER_COUNT, type RandomNumberOptions } from "./engine";

export default function RandomNumberGeneratorTool() {
  return (
    <TextToolShell<RandomNumberOptions>
      config={config}
      icon={Hash}
      colorClass="bg-role-productivity"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ min: "1", max: "100", count: 5, unique: false }}
      actionLabel={(o) => (o.count === 1 ? "Generate number" : `Generate ${o.count} numbers`)}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-2">
              <Label htmlFor="rn-min">Lowest number</Label>
              <Input id="rn-min" inputMode="numeric" className="w-36 min-h-11 font-mono" value={options.min} onChange={(e) => setOptions({ ...options, min: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rn-max">Highest number</Label>
              <Input id="rn-max" inputMode="numeric" className="w-36 min-h-11 font-mono" value={options.max} onChange={(e) => setOptions({ ...options, max: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rn-count">How many (1 to {MAX_NUMBER_COUNT})</Label>
              <Input id="rn-count" type="number" inputMode="numeric" min={1} max={MAX_NUMBER_COUNT} className="w-28 min-h-11" value={options.count} onChange={(e) => {
                const n = Math.round(Number(e.target.value));
                setOptions({ ...options, count: Number.isFinite(n) ? Math.min(MAX_NUMBER_COUNT, Math.max(1, n)) : 1 });
              }} />
            </div>
          </div>
          <CheckOption label="No repeats" checked={options.unique} onChange={(unique) => setOptions({ ...options, unique })} />
        </div>
      )}
    />
  );
}

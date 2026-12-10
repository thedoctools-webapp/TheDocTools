import { Palette } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { ColorResult } from "../shared/ColorControls";
import config from "./tool.config";
import { DEFAULT_RANDOM_COLOR_OPTIONS, MAX_RANDOM_COLORS, type RandomColorFormat, type RandomColorOptions } from "./engine";

const FORMATS: ReadonlyArray<readonly [RandomColorFormat, string]> = [["hex", "HEX"], ["rgb", "RGB"], ["hsl", "HSL"]];

export default function RandomColorGeneratorTool() {
  return (
    <TextToolShell<RandomColorOptions>
      config={config}
      icon={Palette}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_RANDOM_COLOR_OPTIONS}
      actionLabel={(options) => (options.count === 1 ? "Generate colour" : `Generate ${Number.isFinite(options.count) ? options.count : ""} colours`)}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="random-color-count">How many (1 to {MAX_RANDOM_COLORS})</Label>
            <Input id="random-color-count" type="number" inputMode="numeric" min={1} max={MAX_RANDOM_COLORS} className="h-11 w-28" value={Number.isFinite(options.count) ? options.count : ""} onChange={(event) => setOptions({ ...options, count: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
          </div>
          <ChoiceButtons label="Colour form" value={options.format} choices={FORMATS} onChange={(format) => setOptions({ ...options, format })} />
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "None", output: "List of colours" }}
    />
  );
}

import { Grid3X3 } from "lucide-react";
import { ColorField, SvgResult } from "../shared/ColorControls";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_SVG_PATTERN_OPTIONS, type SvgPatternOptions } from "./engine";

export default function SvgPatternGeneratorTool() {
  return (
    <TextToolShell<SvgPatternOptions>
      config={config}
      icon={Grid3X3}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SVG_PATTERN_OPTIONS}
      actionLabel="Generate pattern"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="pattern-color" label="Pattern colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
            <NumberField id="pattern-size" label="Tile size in px" value={options.size} min={4} max={200} onChange={(size) => setOptions({ ...options, size })} />
          </div>
          <ChoiceButtons label="Pattern type" value={options.kind} choices={[["dots", "Dots"], ["lines", "Lines"], ["grid", "Grid"]]} onChange={(kind) => setOptions({ ...options, kind })} />
        </div>
      )}
      renderResult={(output) => <SvgResult output={output} />}
      specs={{ input: "Settings", output: "Code" }}
    />
  );
}

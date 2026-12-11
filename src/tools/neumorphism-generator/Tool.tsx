import { Box } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { ColorField, paintable } from "../shared/ColorControls";
import { CssStage, declStyle } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_NEUMORPH_OPTIONS, NEUMORPH_SHAPE_CHOICES, neumorphDeclarations, type NeumorphOptions } from "./engine";

const NUMBERS = [["size", "Size in px (20 to 600)", 20, 600], ["radius", "Corner radius in px (0 to 300)", 0, 300], ["distance", "Distance in px (1 to 100)", 1, 100], ["blur", "Blur in px (0 to 200)", 0, 200], ["strength", "Shadow strength (1 to 50)", 1, 50]] as const;

export default function NeumorphismGeneratorTool() {
  return (
    <TextToolShell<NeumorphOptions> config={config} icon={Box} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_NEUMORPH_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorField id="neumorph-background" label="Background colour" value={options.background} onChange={(background) => setOptions({ ...options, background })} />
            {NUMBERS.map(([key, label, min, max]) => <NumberField key={key} id={`neumorph-${key}`} label={label} value={options[key]} min={min} max={max} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
          </div>
          <ChoiceRow label="Shape" value={options.shape} choices={NEUMORPH_SHAPE_CHOICES} onChange={(shape) => setOptions({ ...options, shape })} />
          <CssStage label="Preview of the soft shape" make={() => ({ shape: declStyle(neumorphDeclarations(options)), behind: paintable(options.background) })}>
            {({ shape, behind }) => <div className="flex min-h-72 items-center justify-center overflow-auto rounded-md p-10" style={{ background: behind }}><div className="max-w-full shrink-0" style={shape} /></div>}
          </CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

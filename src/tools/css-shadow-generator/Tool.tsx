import { Layers2 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CssPreview } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_CSS_SHADOW_OPTIONS, shadowValue, type CssShadowOptions } from "./engine";

const NUMBERS = [["x", "Shift right in px (-200 to 200)", -200, 200], ["y", "Shift down in px (-200 to 200)", -200, 200], ["blur", "Blur in px (0 to 200)", 0, 200], ["spread", "Spread in px (-200 to 200)", -200, 200], ["opacity", "Opacity in % (0 to 100)", 0, 100]] as const;

export default function CssShadowGeneratorTool() {
  return (
    <TextToolShell<CssShadowOptions>
      config={config}
      icon={Layers2}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CSS_SHADOW_OPTIONS}
      actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
            {NUMBERS.map(([key, label, min, max]) => <NumberField key={key} id={`shadow-${key}`} label={label} value={options[key]} min={min} max={max} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
            <ColorField id="shadow-color" label="Shadow colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
          </div>
          <CheckOption label="Inner shadow (inset)" checked={options.inset} onChange={(inset) => setOptions({ ...options, inset })} />
          <CssPreview label="Preview of the shadow" make={() => ({ boxShadow: shadowValue(options), borderRadius: "12px" })} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }}
    />
  );
}

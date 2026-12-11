import { Blend, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CssPreview } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_GRADIENT_OPTIONS, GRADIENT_KINDS, gradientValue, MAX_GRADIENT_STOPS, MIN_GRADIENT_STOPS, type GradientOptions, type GradientStop } from "./engine";

export default function GradientGeneratorTool() {
  return (
    <TextToolShell<GradientOptions>
      config={config}
      icon={Blend}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_GRADIENT_OPTIONS}
      actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => {
        const setStop = (index: number, change: Partial<GradientStop>) => setOptions({ ...options, stops: options.stops.map((stop, at) => (at === index ? { ...stop, ...change } : stop)) });
        return (
          <div className="space-y-4">
            <ChoiceRow label="Gradient type" value={options.kind} choices={GRADIENT_KINDS} onChange={(kind) => setOptions({ ...options, kind })} />
            {options.kind !== "radial" && <NumberField id="gradient-angle" label={options.kind === "conic" ? "Start angle in degrees (0 to 360)" : "Angle in degrees (0 to 360)"} value={options.angle} min={0} max={360} onChange={(angle) => setOptions({ ...options, angle })} />}
            <ul className="space-y-3">
              {options.stops.map((stop, index) => (
                <li key={index} className="flex flex-wrap items-end gap-3">
                  <ColorField id={`gradient-color-${index + 1}`} label={`Colour ${index + 1}`} value={stop.color} onChange={(color) => setStop(index, { color })} />
                  <NumberField id={`gradient-position-${index + 1}`} label={`Position ${index + 1} (%)`} value={stop.position} min={0} max={100} onChange={(position) => setStop(index, { position })} />
                  {options.stops.length > MIN_GRADIENT_STOPS && <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove colour ${index + 1}`} onClick={() => setOptions({ ...options, stops: options.stops.filter((_, at) => at !== index) })}><Trash2 className="h-4 w-4" /></Button>}
                </li>
              ))}
            </ul>
            {options.stops.length < MAX_GRADIENT_STOPS && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setOptions({ ...options, stops: [...options.stops, { color: "#ffffff", position: 100 }] })}><Plus className="h-4 w-4" aria-hidden="true" /> Add colour</Button>}
            <CssPreview label="Preview of the gradient" make={() => ({ background: gradientValue(options) })} />
          </div>
        );
      }}
      specs={{ input: "Settings", output: "CSS code" }}
    />
  );
}

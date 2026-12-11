import { Plus, Trash2, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { AnimatedSample } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_GRADIENT_ANIMATOR_OPTIONS, GRADIENT_SLIDE, MAX_ANIMATOR_COLORS, MIN_ANIMATOR_COLORS, animatedGradientValue, gradientAnimatorDuration, type GradientAnimatorOptions } from "./engine";

export default function CssGradientAnimatorTool() {
  return (
    <TextToolShell<GradientAnimatorOptions> config={config} icon={Waves} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_GRADIENT_ANIMATOR_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <ul className="space-y-3">
            {options.colors.map((color, index) => (
              <li key={index} className="flex flex-wrap items-end gap-3">
                <ColorField id={`animator-color-${index + 1}`} label={`Colour ${index + 1}`} value={color} onChange={(next) => setOptions({ ...options, colors: options.colors.map((old, at) => (at === index ? next : old)) })} />
                {options.colors.length > MIN_ANIMATOR_COLORS && <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove colour ${index + 1}`} onClick={() => setOptions({ ...options, colors: options.colors.filter((_, at) => at !== index) })}><Trash2 className="h-4 w-4" /></Button>}
              </li>
            ))}
          </ul>
          {options.colors.length < MAX_ANIMATOR_COLORS && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setOptions({ ...options, colors: [...options.colors, "#ffffff"] })}><Plus className="h-4 w-4" aria-hidden="true" /> Add colour</Button>}
          <div className="flex flex-wrap gap-3">
            <NumberField id="animator-angle" label="Angle in degrees (0 to 360)" value={options.angle} min={0} max={360} onChange={(angle) => setOptions({ ...options, angle })} />
            <NumberField id="animator-duration" label="Duration in seconds (1 to 300)" value={options.duration} min={1} max={300} step={0.5} onChange={(duration) => setOptions({ ...options, duration })} />
          </div>
          <CheckOption label="Add a rule that switches it off for reduced motion" checked={options.reducedMotion} onChange={(reducedMotion) => setOptions({ ...options, reducedMotion })} />
          <AnimatedSample label="Sample of the moving gradient" sampleClassName="h-44 w-full rounded-md" make={() => ({ frames: GRADIENT_SLIDE.map((backgroundPosition) => ({ backgroundPosition })), timing: { duration: gradientAnimatorDuration(options) * 1000, easing: "ease", iterations: Infinity }, style: { background: animatedGradientValue(options), backgroundSize: "400% 400%" } })} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

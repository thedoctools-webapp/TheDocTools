import { Clapperboard } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField, SelectField, TextField } from "../shared/TextOptionControls";
import { AnimatedSample } from "../shared/CssPreview";
import { EASING_CHOICES } from "../shared/cssValues";
import config from "./tool.config";
import { ANIMATION_DIRECTIONS, ANIMATION_FILLS, ANIMATION_PRESETS, DEFAULT_ANIMATION_OPTIONS, animationFrames, animationTiming, playTiming, type AnimationOptions } from "./engine";

const PRESETS = Object.entries(ANIMATION_PRESETS).map(([key, preset]) => [key, preset.label] as const);
const pairs = (values: ReadonlyArray<string>) => values.map((value) => [value, value] as const);

export default function CssAnimationGeneratorTool() {
  return (
    <TextToolShell<AnimationOptions> config={config} icon={Clapperboard} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_ANIMATION_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <SelectField id="animation-preset" label="Animation" value={options.preset} choices={PRESETS} onChange={(preset) => setOptions({ ...options, preset })} />
          <div className="flex flex-wrap gap-3">
            <NumberField id="animation-duration" label="Duration in seconds (0.05 to 120)" value={options.duration} min={0.05} max={120} step={0.05} onChange={(duration) => setOptions({ ...options, duration })} />
            <NumberField id="animation-delay" label="Delay in seconds (0 to 120)" value={options.delay} min={0} max={120} step={0.05} onChange={(delay) => setOptions({ ...options, delay })} />
            <TextField id="animation-iterations" label="Repeats (a number or infinite)" value={options.iterations} onChange={(iterations) => setOptions({ ...options, iterations })} />
          </div>
          <ChoiceRow label="Easing" value={options.easing} choices={EASING_CHOICES as ReadonlyArray<readonly [string, string]>} onChange={(easing) => setOptions({ ...options, easing })} />
          <ChoiceRow label="Direction" value={options.direction} choices={pairs(ANIMATION_DIRECTIONS)} onChange={(direction) => setOptions({ ...options, direction })} />
          <ChoiceRow label="Fill mode" value={options.fill} choices={pairs(ANIMATION_FILLS)} onChange={(fill) => setOptions({ ...options, fill })} />
          <CheckOption label="Add a rule that switches it off for reduced motion" checked={options.reducedMotion} onChange={(reducedMotion) => setOptions({ ...options, reducedMotion })} />
          <AnimatedSample label="Sample of the animation" sampleClassName="h-20 w-20 rounded-lg bg-primary" make={() => ({ frames: animationFrames(options), timing: playTiming(animationTiming(options)) })} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

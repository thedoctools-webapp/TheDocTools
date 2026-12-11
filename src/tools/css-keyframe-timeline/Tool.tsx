import { Clock, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField, TextField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { AnimatedSample, declStyle } from "../shared/CssPreview";
import { EASING_CHOICES } from "../shared/cssValues";
import { ANIMATION_DIRECTIONS, playTiming } from "../css-animation-generator/engine";
import config from "./tool.config";
import { DEFAULT_TIMELINE_OPTIONS, MAX_TIMELINE_FRAMES, MIN_TIMELINE_FRAMES, timelineFrames, timelineTiming, type TimelineFrame, type TimelineOptions } from "./engine";

const NUMBERS = [["at", "Position in % (0 to 100)", 0, 100, undefined], ["x", "Move right in px", -2000, 2000, undefined], ["y", "Move down in px", -2000, 2000, undefined], ["rotate", "Turn in degrees", -3600, 3600, undefined], ["scale", "Scale (0 to 10)", 0, 10, 0.1], ["opacity", "Opacity (0 to 1)", 0, 1, 0.05]] as const;
const DIRECTIONS = ANIMATION_DIRECTIONS.map((value) => [value, value] as const);

export default function CssKeyframeTimelineTool() {
  return (
    <TextToolShell<TimelineOptions> config={config} icon={Clock} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_TIMELINE_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => {
        const setFrame = (index: number, change: Partial<TimelineFrame>) => setOptions({ ...options, frames: options.frames.map((frame, at) => (at === index ? { ...frame, ...change } : frame)) });
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <TextField id="timeline-name" label="Animation name" value={options.name} onChange={(name) => setOptions({ ...options, name })} />
              <NumberField id="timeline-duration" label="Duration in seconds (0.05 to 120)" value={options.duration} min={0.05} max={120} step={0.05} onChange={(duration) => setOptions({ ...options, duration })} />
              <TextField id="timeline-iterations" label="Repeats (a number or infinite)" value={options.iterations} onChange={(iterations) => setOptions({ ...options, iterations })} />
            </div>
            <ChoiceRow label="Easing" value={options.easing} choices={EASING_CHOICES as ReadonlyArray<readonly [string, string]>} onChange={(easing) => setOptions({ ...options, easing })} />
            <ChoiceRow label="Direction" value={options.direction} choices={DIRECTIONS} onChange={(direction) => setOptions({ ...options, direction })} />
            <ol className="space-y-3">
              {options.frames.map((frame, index) => (
                <li key={index}>
                  <fieldset className="rounded-md border border-border p-3">
                    <legend className="px-1 text-sm font-medium text-foreground">Keyframe {index + 1}</legend>
                    <div className="flex flex-wrap items-end gap-3">
                      {NUMBERS.map(([key, label, min, max, step]) => <NumberField key={key} id={`timeline-${key}-${index + 1}`} label={label} value={frame[key]} min={min} max={max} step={step} onChange={(value) => setFrame(index, { [key]: value })} />)}
                      <ColorField id={`timeline-color-${index + 1}`} label="Colour" value={frame.color} onChange={(color) => setFrame(index, { color })} />
                      {options.frames.length > MIN_TIMELINE_FRAMES && <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove keyframe ${index + 1}`} onClick={() => setOptions({ ...options, frames: options.frames.filter((_, at) => at !== index) })}><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  </fieldset>
                </li>
              ))}
            </ol>
            {options.frames.length < MAX_TIMELINE_FRAMES && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setOptions({ ...options, frames: [...options.frames, { at: 50, x: 75, y: -40, rotate: 180, scale: 1, opacity: 1, color: "#10b981" }] })}><Plus className="h-4 w-4" aria-hidden="true" /> Add keyframe</Button>}
            <CheckOption label="Add a rule that switches it off for reduced motion" checked={options.reducedMotion} onChange={(reducedMotion) => setOptions({ ...options, reducedMotion })} />
            <AnimatedSample label="Sample of the keyframes" sampleClassName="h-16 w-16 rounded-lg" make={() => { const frames = timelineFrames(options); return { frames: frames.map((frame) => ({ offset: frame.at / 100, ...declStyle(frame.declarations) })) as Keyframe[], timing: playTiming(timelineTiming(options)), style: declStyle(frames[0].declarations) }; }} />
          </div>
        );
      }}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

import { Pentagon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { CLIP_PRESETS, CLIP_SHAPE_CHOICES, DEFAULT_CLIP_PATH_OPTIONS, clipPathValue, type ClipPathOptions } from "./engine";

const CENTER = [["centerX", "Centre across in % (-100 to 200)", -100, 200], ["centerY", "Centre down in % (-100 to 200)", -100, 200]] as const;
const FIELDS: Record<string, ReadonlyArray<readonly [keyof ClipPathOptions, string, number, number]>> = {
  circle: [["radius", "Radius in % (1 to 200)", 1, 200], ...CENTER],
  ellipse: [["radiusX", "Radius across in % (1 to 200)", 1, 200], ["radiusY", "Radius down in % (1 to 200)", 1, 200], ...CENTER],
  inset: [["top", "From the top in % (0 to 100)", 0, 100], ["right", "From the right in % (0 to 100)", 0, 100], ["bottom", "From the bottom in % (0 to 100)", 0, 100], ["left", "From the left in % (0 to 100)", 0, 100], ["round", "Rounded corners in px (0 to 500)", 0, 500]],
};

export default function CssClipPathGeneratorTool() {
  return (
    <TextToolShell<ClipPathOptions> config={config} icon={Pentagon} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_CLIP_PATH_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <ChoiceRow label="Shape type" value={options.shape} choices={CLIP_SHAPE_CHOICES} onChange={(shape) => setOptions({ ...options, shape })} />
          {options.shape === "polygon" ? (
            <>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Ready shapes">
                {CLIP_PRESETS.map(([name, points]) => <Button key={name} type="button" size="sm" variant={options.points === points ? "default" : "outline"} aria-pressed={options.points === points} className="min-h-11" onClick={() => setOptions({ ...options, points })}>{name}</Button>)}
              </div>
              <div className="space-y-1">
                <Label htmlFor="clip-points">Points (across then down, in %)</Label>
                <Textarea id="clip-points" className="max-w-xl font-mono" rows={4} spellCheck={false} value={options.points} onChange={(event) => setOptions({ ...options, points: event.target.value })} />
                <p className="text-xs text-muted-foreground">Separate points with commas or new lines. 0% 0% is the top left corner, 100% 100% the bottom right.</p>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FIELDS[options.shape]?.map(([key, label, min, max]) => <NumberField key={key} id={`clip-${key}`} label={label} value={options[key] as number} min={min} max={max} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
            </div>
          )}
          <CssStage label="Preview of the clipped shape" make={() => clipPathValue(options)}>
            {(clipPath) => <div className="flex min-h-72 items-center justify-center"><div className="h-56 w-56 max-w-full bg-primary" style={{ clipPath }} /></div>}
          </CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

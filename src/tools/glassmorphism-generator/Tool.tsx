import { useState } from "react";
import { Sparkles } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CssStage, declStyle } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_GLASS_OPTIONS, glassDeclarations, type GlassOptions } from "./engine";

const BACKDROPS = { purple: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", sunset: "linear-gradient(135deg, #ff9a9e 0%, #fad0c4 50%, #fbc2eb 100%)", ocean: "linear-gradient(135deg, #2af598 0%, #009efd 100%)", night: "linear-gradient(135deg, #1f1c2c 0%, #928dab 100%)" } as const;
const BACKDROP_CHOICES = [["purple", "Purple"], ["sunset", "Sunset"], ["ocean", "Ocean"], ["night", "Night"]] as const;
const NUMBERS = [["tintOpacity", "Tint opacity in % (0 to 100)", 0, 100], ["blur", "Blur in px (0 to 100)", 0, 100], ["saturation", "Saturation in % (0 to 300)", 0, 300], ["borderOpacity", "Border opacity in % (0 to 100)", 0, 100], ["borderWidth", "Border width in px (0 to 20)", 0, 20], ["radius", "Corner radius in px (0 to 200)", 0, 200]] as const;

function GlassPreview({ options }: { options: GlassOptions }) {
  const [backdrop, setBackdrop] = useState<keyof typeof BACKDROPS>("purple");
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">Sample backdrop (not part of the code)</p>
      <ChoiceButtons<keyof typeof BACKDROPS> label="Sample backdrop" value={backdrop} choices={BACKDROP_CHOICES} onChange={setBackdrop} />
      <CssStage label="Preview of the glass panel" make={() => declStyle(glassDeclarations(options))}>
        {(style) => (
          <div className="relative flex min-h-72 items-center justify-center overflow-hidden rounded-md p-6" style={{ background: BACKDROPS[backdrop] }}>
            <div className="absolute left-8 top-8 h-24 w-24 rounded-full bg-white/70" aria-hidden="true" />
            <div className="absolute bottom-6 right-10 h-28 w-28 rounded-full bg-black/40" aria-hidden="true" />
            <div className="relative w-full max-w-xs p-6 text-white" style={style}>
              <p className="text-lg font-bold">Glass panel</p>
              <p className="text-sm">What sits behind the panel shows through, blurred.</p>
            </div>
          </div>
        )}
      </CssStage>
    </div>
  );
}

export default function GlassmorphismGeneratorTool() {
  return (
    <TextToolShell<GlassOptions> config={config} icon={Sparkles} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_GLASS_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorField id="glass-tint" label="Tint colour" value={options.tint} onChange={(tint) => setOptions({ ...options, tint })} />
            <ColorField id="glass-border" label="Border colour" value={options.borderColor} onChange={(borderColor) => setOptions({ ...options, borderColor })} />
            {NUMBERS.map(([key, label, min, max]) => <NumberField key={key} id={`glass-${key}`} label={label} value={options[key]} min={min} max={max} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
          </div>
          <GlassPreview options={options} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

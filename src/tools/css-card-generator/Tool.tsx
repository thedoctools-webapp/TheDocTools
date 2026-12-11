import { CreditCard } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CssStage, declStyle } from "../shared/CssPreview";
import config from "./tool.config";
import { CARD_SHADOW_CHOICES, DEFAULT_CARD_OPTIONS, cardContrast, cardDeclarations, type CardOptions } from "./engine";

export default function CssCardGeneratorTool() {
  return (
    <TextToolShell<CardOptions> config={config} icon={CreditCard} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_CARD_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorField id="card-background" label="Background colour" value={options.background} onChange={(background) => setOptions({ ...options, background })} />
            <ColorField id="card-text" label="Text colour" value={options.text} onChange={(text) => setOptions({ ...options, text })} />
            <NumberField id="card-radius" label="Corner radius in px (0 to 100)" value={options.radius} min={0} max={100} onChange={(radius) => setOptions({ ...options, radius })} />
            <NumberField id="card-padding" label="Padding in px (0 to 100)" value={options.padding} min={0} max={100} onChange={(padding) => setOptions({ ...options, padding })} />
          </div>
          <ChoiceRow label="Shadow" value={options.shadow} choices={CARD_SHADOW_CHOICES} onChange={(shadow) => setOptions({ ...options, shadow })} />
          <CheckOption label="Thin border" checked={options.border} onChange={(border) => setOptions({ ...options, border })} />
          <CheckOption label="Lift when pointed at" checked={options.hoverLift} onChange={(hoverLift) => setOptions({ ...options, hoverLift })} />
          <CssStage label="Preview of the card" make={() => ({ style: declStyle(cardDeclarations(options)), contrast: cardContrast(options) })}>
            {({ style, contrast }) => (
              <div className="space-y-3">
                <div className="flex min-h-56 items-center justify-center p-4">
                  <div className="w-full max-w-xs" style={style}>
                    <p style={{ margin: "0 0 8px", fontSize: "1.25rem", fontWeight: 600 }}>Card title</p>
                    <p style={{ margin: 0, lineHeight: 1.6 }}>A short line of body text to judge the colours and spacing.</p>
                  </div>
                </div>
                <p className="text-sm text-foreground">{contrast}</p>
              </div>
            )}
          </CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

import { MoveVertical } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_SCROLLBAR_OPTIONS, scrollbarCss, type ScrollbarOptions } from "./engine";

const NUMBERS = [["width", "Width in px (2 to 40)", 2, 40], ["thumbRadius", "Thumb radius in px (0 to 40)", 0, 40], ["trackRadius", "Track radius in px (0 to 40)", 0, 40], ["border", "Space around the thumb in px (0 to 10)", 0, 10]] as const;
const COLORS = [["thumb", "Thumb colour"], ["thumbHover", "Thumb colour when pointed at"], ["track", "Track colour"]] as const;

export default function CssScrollbarStylerTool() {
  return (
    <TextToolShell<ScrollbarOptions> config={config} icon={MoveVertical} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_SCROLLBAR_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {COLORS.map(([key, label]) => <ColorField key={key} id={`scrollbar-${key}`} label={label} value={options[key]} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
            {NUMBERS.map(([key, label, min, max]) => <NumberField key={key} id={`scrollbar-${key}`} label={label} value={options[key]} min={min} max={max} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
          </div>
          {/* The sample's style sheet is the engine's own output, built only from read colours and numbers. */}
          <CssStage label="Sample box with the styled scrollbar" make={() => scrollbarCss(options, ".scrollbar-styler-sample")}>
            {(css) => (
              <>
                <style>{css}</style>
                <div className="scrollbar-styler-sample h-56 overflow-y-scroll rounded-md border border-border bg-card p-4 text-sm text-foreground" tabIndex={0}>
                  {Array.from({ length: 24 }, (_, index) => <p key={index} className="mb-3">Line {index + 1} of the sample. Scroll this box to see the scrollbar.</p>)}
                </div>
              </>
            )}
          </CssStage>
          <p className="text-xs text-muted-foreground">Phones and macOS often show a thin overlay scrollbar that ignores part of this styling.</p>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

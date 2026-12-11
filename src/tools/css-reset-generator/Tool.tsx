import { Eraser } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_RESET_OPTIONS, RESET_SECTIONS, type ResetOptions } from "./engine";

export default function CssResetGeneratorTool() {
  return (
    <TextToolShell<ResetOptions> config={config} icon={Eraser} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_RESET_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <fieldset>
            <legend className="text-sm font-medium text-foreground">Sections to include</legend>
            <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {RESET_SECTIONS.map((section) => <CheckOption key={section.key} label={section.label} checked={options.sections[section.key] !== false} onChange={(checked) => setOptions({ ...options, sections: { ...options.sections, [section.key]: checked } })} />)}
            </div>
          </fieldset>
          <CheckOption label="Short form (no spaces, line breaks or comments)" checked={options.minify} onChange={(minify) => setOptions({ ...options, minify })} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}

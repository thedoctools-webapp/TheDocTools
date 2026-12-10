import { Palette } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { ColorField, ColorResult } from "../shared/ColorControls";
import config from "./tool.config";
import { DEFAULT_TINT_SHADE_OPTIONS, type ScaleFormat, type TintShadeOptions } from "./engine";

const FORMATS: ReadonlyArray<readonly [ScaleFormat, string]> = [["list", "List with contrast"], ["css", "CSS variables"], ["tailwind", "Tailwind entry"]];

export default function TintShadeGeneratorTool() {
  return (
    <TextToolShell<TintShadeOptions>
      config={config}
      icon={Palette}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TINT_SHADE_OPTIONS}
      actionLabel="Create scale"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="tint-base" label="Base colour" value={options.base} onChange={(base) => setOptions({ ...options, base })} />
            {options.format !== "list" && (
              <div className="space-y-1">
                <Label htmlFor="tint-name">Name</Label>
                <Input id="tint-name" className="h-11 w-40 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} value={options.name} onChange={(event) => setOptions({ ...options, name: event.target.value })} />
              </div>
            )}
          </div>
          <ChoiceButtons label="Output form" value={options.format} choices={FORMATS} onChange={(format) => setOptions({ ...options, format })} />
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "One colour", output: "11 steps" }}
    />
  );
}

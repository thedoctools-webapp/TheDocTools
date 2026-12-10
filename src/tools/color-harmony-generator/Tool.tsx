import { Palette } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { ColorField, ColorResult } from "../shared/ColorControls";
import type { ToolConfig } from "../types";
import config from "./tool.config";
import { DEFAULT_HARMONY_OPTIONS, HARMONY_LABELS, type HarmonyFormat, type HarmonyOptions } from "./engine";

const FORMATS: ReadonlyArray<readonly [HarmonyFormat, string]> = [["list", "List"], ["css", "CSS variables"]];

/** The scheme builder, shared by Color Harmony Generator and Color Palette Generator. */
export function HarmonyTool({ config, defaults, actionLabel }: { config: ToolConfig; defaults: HarmonyOptions; actionLabel: string }) {
  return (
    <TextToolShell<HarmonyOptions>
      config={config}
      icon={Palette}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={defaults}
      actionLabel={actionLabel}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="harmony-base" label="Base colour" value={options.base} onChange={(base) => setOptions({ ...options, base })} />
            {options.format === "css" && (
              <div className="space-y-1">
                <Label htmlFor="harmony-name">Name</Label>
                <Input id="harmony-name" className="h-11 w-40 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} value={options.name} onChange={(event) => setOptions({ ...options, name: event.target.value })} />
              </div>
            )}
          </div>
          <ChoiceButtons label="Colour scheme" value={options.harmony} choices={HARMONY_LABELS} onChange={(harmony) => setOptions({ ...options, harmony })} />
          <ChoiceButtons label="Output form" value={options.format} choices={FORMATS} onChange={(format) => setOptions({ ...options, format })} />
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "One colour", output: "Colour scheme" }}
    />
  );
}

export default function ColorHarmonyGeneratorTool() {
  return <HarmonyTool config={config} defaults={DEFAULT_HARMONY_OPTIONS} actionLabel="Create scheme" />;
}

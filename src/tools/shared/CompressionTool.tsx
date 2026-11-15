import { Minimize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import type { EngineContext, EngineResult, FileInput, ToolConfig } from "../types";
import type { CompressionPreset } from "./compressPdf";
import { Button } from "@/components/ui/button";

type EngineLoader = () => Promise<{ run: (input: FileInput[], options: { preset: CompressionPreset }, ctx: EngineContext) => Promise<EngineResult> }>;

const PRESETS: { value: CompressionPreset; label: string; detail: string }[] = [
  { value: "web", label: "Web", detail: "Smallest file, lower detail" },
  { value: "balanced", label: "Balanced", detail: "Everyday sharing" },
  { value: "print", label: "Print", detail: "Sharper pages, larger files" },
];

export default function CompressionTool({ config, loadEngine, defaultPreset, availablePresets = ["web", "balanced", "print"] }: {
  config: ToolConfig;
  loadEngine: EngineLoader;
  defaultPreset: CompressionPreset;
  availablePresets?: CompressionPreset[];
}) {
  return (
    <ToolShell<{ preset: CompressionPreset }>
      config={config}
      icon={Minimize2}
      loadEngine={loadEngine}
      defaultOptions={{ preset: defaultPreset }}
      reorderable={false}
      actionLabel={(count) => count > 1 ? `Compress ${count} PDFs` : config.name}
      renderOptions={(options, setOptions) => (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Image quality</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PRESETS.filter((preset) => availablePresets.includes(preset.value)).map((preset) => (
              <Button
                key={preset.value}
                type="button"
                variant={options.preset === preset.value ? "default" : "outline"}
                className="h-auto min-h-14 flex-col items-start gap-1 whitespace-normal text-left"
                aria-pressed={options.preset === preset.value}
                onClick={() => setOptions({ preset: preset.value })}
              >
                <span>{preset.label}</span>
                <span className="text-xs font-normal opacity-80">{preset.detail}</span>
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    />
  );
}
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { ReverseMode } from "./engine";
import config from "./tool.config";

const MODES: { value: ReverseMode; label: string }[] = [
  { value: "characters", label: "Characters" },
  { value: "words", label: "Words" },
  { value: "lines", label: "Lines" },
];

export default function TextReverserTool() {
  return (
    <TextToolShell<{ mode: ReverseMode }>
      config={config}
      icon={Repeat}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ mode: "characters" }}
      actionLabel={(options) => `Reverse ${options.mode}`}
      renderOptions={(options, setOptions) => (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Reverse by</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Reversal mode">
            {MODES.map((mode) => (
              <Button key={mode.value} type="button" size="sm" variant={options.mode === mode.value ? "default" : "outline"} aria-pressed={options.mode === mode.value} onClick={() => setOptions({ mode: mode.value })}>
                {mode.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      specs={{ input: "Text", output: "Reversed text", maxSize: "1 MB" }}
    />
  );
}
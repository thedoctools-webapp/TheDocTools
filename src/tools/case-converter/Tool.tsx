import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { CaseMode } from "./engine";
import config from "./tool.config";

const MODES: { value: CaseMode; label: string }[] = [
  { value: "uppercase", label: "UPPERCASE" },
  { value: "lowercase", label: "lowercase" },
  { value: "title", label: "Title Case" },
  { value: "sentence", label: "Sentence case" },
  { value: "alternating", label: "aLtErNaTiNg" },
  { value: "inverse", label: "InVeRsE" },
];

export default function CaseConverterTool() {
  return (
    <TextToolShell<{ mode: CaseMode }>
      config={config}
      icon={ArrowUpDown}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ mode: "uppercase" }}
      actionLabel={(options) => `Convert to ${MODES.find((mode) => mode.value === options.mode)?.label ?? "uppercase"}`}
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Text case">
          {MODES.map((mode) => (
            <Button key={mode.value} type="button" variant={options.mode === mode.value ? "default" : "outline"} size="sm" aria-pressed={options.mode === mode.value} onClick={() => setOptions({ mode: mode.value })}>
              {mode.label}
            </Button>
          ))}
        </div>
      )}
      specs={{ input: "Text", output: "Converted text", maxSize: "1 MB" }}
    />
  );
}
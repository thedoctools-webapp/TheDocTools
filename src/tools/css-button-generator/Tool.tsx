import { MousePointerClick } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ColorField, ColorResult } from "../shared/ColorControls";
import { NumberField } from "../shared/TextOptionControls";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_CSS_BUTTON_OPTIONS, type CssButtonOptions } from "./engine";

export default function CssButtonGeneratorTool() {
  return (
    <TextToolShell<CssButtonOptions>
      config={config}
      icon={MousePointerClick}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CSS_BUTTON_OPTIONS}
      actionLabel="Generate button"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="button-color" label="Button colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
            <NumberField id="button-radius" label="Corner radius in px" value={options.radius} min={0} max={100} onChange={(radius) => setOptions({ ...options, radius })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="button-label">Button text</Label>
            <Input id="button-label" className="h-11 max-w-sm" maxLength={80} value={options.label} onChange={(event) => setOptions({ ...options, label: event.target.value })} />
          </div>
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "Settings", output: "Code" }}
    />
  );
}

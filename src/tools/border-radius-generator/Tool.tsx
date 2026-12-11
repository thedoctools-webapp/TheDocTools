import { Square } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { CssPreview } from "../shared/CssPreview";
import config from "./tool.config";
import { borderRadiusValue, DEFAULT_BORDER_RADIUS_OPTIONS, RADIUS_LIMITS, RADIUS_UNITS, type BorderRadiusOptions } from "./engine";

const CORNERS = [["topLeft", "Top left"], ["topRight", "Top right"], ["bottomLeft", "Bottom left"], ["bottomRight", "Bottom right"]] as const;

export default function BorderRadiusGeneratorTool() {
  return (
    <TextToolShell<BorderRadiusOptions>
      config={config}
      icon={Square}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_BORDER_RADIUS_OPTIONS}
      actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <ChoiceRow label="Unit" value={options.unit} choices={RADIUS_UNITS} onChange={(unit) => setOptions({ ...options, unit })} />
          <div className="grid max-w-xs grid-cols-2 gap-3">
            {CORNERS.map(([key, label]) => (
              <NumberField key={key} id={`radius-${key}`} label={`${label} (0 to ${RADIUS_LIMITS[options.unit]})`} value={options[key]} min={0} max={RADIUS_LIMITS[options.unit]} step={options.unit === "rem" ? 0.25 : 1} onChange={(value) => setOptions({ ...options, [key]: value })} />
            ))}
          </div>
          <CssPreview label="Preview of the rounded box" make={() => ({ borderRadius: borderRadiusValue(options), background: "hsl(var(--primary))" })} />
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }}
    />
  );
}

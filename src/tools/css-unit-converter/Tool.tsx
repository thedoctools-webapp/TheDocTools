import { Ruler } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_CSS_UNIT_OPTIONS, type CssUnitOptions } from "./engine";

const FIELDS: ReadonlyArray<readonly [keyof CssUnitOptions, string]> = [["fontSize", "Font size in px (for rem and em)"], ["viewportWidth", "Viewport width in px (for vw)"], ["viewportHeight", "Viewport height in px (for vh)"]];

export default function CssUnitConverterTool() {
  return (
    <TextToolShell<CssUnitOptions>
      config={config}
      icon={Ruler}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CSS_UNIT_OPTIONS}
      actionLabel="Convert units"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-3">
          {FIELDS.map(([key, label]) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`css-unit-${key}`}>{label}</Label>
              <Input id={`css-unit-${key}`} type="number" inputMode="decimal" min={0} step="any" className="h-11 w-32" value={Number.isFinite(options[key]) ? options[key] : ""} onChange={(event) => setOptions({ ...options, [key]: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
            </div>
          ))}
        </div>
      )}
      specs={{ input: "One CSS length per line", output: "Conversions", maxSize: "1 MB" }}
    />
  );
}

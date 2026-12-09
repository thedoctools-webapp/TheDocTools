import { WrapText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_TEXT_WRAP_OPTIONS, MAX_WRAP_WIDTH, MIN_WRAP_WIDTH, type TextWrapOptions } from "./engine";

export default function TextWrapTool() {
  return (
    <TextToolShell<TextWrapOptions>
      config={config}
      icon={WrapText}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TEXT_WRAP_OPTIONS}
      actionLabel="Wrap text"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="wrap-width">Line width in characters ({MIN_WRAP_WIDTH} to {MAX_WRAP_WIDTH})</Label>
          <Input id="wrap-width" type="number" inputMode="numeric" min={MIN_WRAP_WIDTH} max={MAX_WRAP_WIDTH} step={1} className="h-11 w-28" value={Number.isFinite(options.width) ? options.width : ""} onChange={(event) => setOptions({ width: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
        </div>
      )}
      specs={{ input: "Text", output: "Text", maxSize: "1 MB" }}
    />
  );
}

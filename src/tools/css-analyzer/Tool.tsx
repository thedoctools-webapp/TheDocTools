import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { DEFAULT_CSS_ANALYZER_OPTIONS, type CssAnalyzerOptions } from "./engine";

export default function CssAnalyzerTool() {
  return (
    <TextToolShell<CssAnalyzerOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CSS_ANALYZER_OPTIONS}
      actionLabel="Analyze CSS"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="css-analyzer-top">Properties to list (1 to 100)</Label>
          <Input id="css-analyzer-top" type="number" inputMode="numeric" min={1} max={100} step={1} className="h-11 w-32" value={Number.isFinite(options.top) ? options.top : ""} onChange={(event) => setOptions({ ...options, top: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
        </div>
      )}
      specs={{ input: "CSS", output: "Analysis report", maxSize: "1 MB" }}
    />
  );
}

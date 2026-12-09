import { Type } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_INSPECT_OPTIONS, type InspectOptions } from "./engine";

export default function UnicodeInspectorTool() {
  return (
    <TextToolShell<InspectOptions>
      config={config}
      icon={Type}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_INSPECT_OPTIONS}
      actionLabel="Inspect code points"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="inspect-limit">Code points to list (1 to 10000)</Label>
          <Input id="inspect-limit" type="number" inputMode="numeric" min={1} max={10000} step={1} className="h-11 w-32" value={Number.isFinite(options.limit) ? options.limit : ""} onChange={(event) => setOptions({ ...options, limit: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
        </div>
      )}
      specs={{ input: "Text", output: "Code point table", maxSize: "1 MB" }}
    />
  );
}

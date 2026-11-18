import { Repeat } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import TextToolShell from "../text/TextToolShell";
import type { RepeatSeparator } from "./engine";
import config from "./tool.config";

interface RepeatOptions { count: number; separator: RepeatSeparator }

export default function TextRepeaterTool() {
  return (
    <TextToolShell<RepeatOptions>
      config={config}
      icon={Repeat}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ count: 5, separator: "\n" }}
      actionLabel="Repeat text"
      renderOptions={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="repeat-count">Repeat count</Label><Input id="repeat-count" type="number" min={1} max={1000} step={1} value={options.count} onChange={(event) => setOptions({ ...options, count: Math.max(1, Math.min(1000, Number(event.target.value) || 1)) })} /></div>
          <div className="space-y-2"><Label htmlFor="repeat-separator">Separator</Label><Select value={options.separator} onValueChange={(separator) => setOptions({ ...options, separator: separator as RepeatSeparator })}><SelectTrigger id="repeat-separator"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="\n">New line</SelectItem><SelectItem value=" ">Space</SelectItem><SelectItem value=", ">Comma</SelectItem><SelectItem value="none">None</SelectItem></SelectContent></Select></div>
        </div>
      )}
      specs={{ input: "Text", output: "Repeated text", maxSize: "1 MB result" }}
    />
  );
}
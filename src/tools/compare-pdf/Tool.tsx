import { GitCompare } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import type { CompareOptions } from "./engine";

const ComparePdfTool = () => (
  <ToolShell<CompareOptions>
    config={config}
    icon={GitCompare}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ ignoreCase: false }}
    reorderable
    actionLabel={() => "Compare PDFs"}
    renderOptions={(o, set, files) => (
      <div className="space-y-3">
        {files.length === 2 && (
          <p className="text-sm text-muted-foreground">
            Changes are shown from <span className="text-foreground">{files[0].name}</span> to <span className="text-foreground">{files[1].name}</span>.
          </p>
        )}
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor="cmp-case">Ignore upper and lower case</Label>
          <Switch id="cmp-case" checked={o.ignoreCase} onCheckedChange={(v) => set({ ...o, ignoreCase: v })} />
        </div>
      </div>
    )}
  />
);

export default ComparePdfTool;

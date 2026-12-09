import { FileText } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { DEFAULT_ROBOTS_OPTIONS, type RobotsOptions } from "./engine";

export default function RobotsTxtTesterTool() {
  return (
    <TextToolShell<RobotsOptions>
      config={config}
      icon={FileText}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_ROBOTS_OPTIONS}
      actionLabel="Test path"
      renderOptions={(options, setOptions) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="robots-path">Path or address to test</Label>
            <Input id="robots-path" className="h-11 font-mono" spellCheck={false} placeholder="/admin/settings" value={options.path} onChange={(event) => setOptions({ ...options, path: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="robots-agent">Crawler name (empty for any crawler)</Label>
            <Input id="robots-agent" className="h-11 font-mono" spellCheck={false} placeholder="Googlebot" value={options.agent} onChange={(event) => setOptions({ ...options, agent: event.target.value })} />
          </div>
        </div>
      )}
      specs={{ input: "robots.txt text", output: "Verdict and deciding rule", maxSize: "1 MB" }}
    />
  );
}

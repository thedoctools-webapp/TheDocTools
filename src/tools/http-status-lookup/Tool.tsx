import { Globe } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_HTTP_STATUS_OPTIONS, type HttpStatusOptions } from "./engine";

export default function HttpStatusLookupTool() {
  return (
    <TextToolShell<HttpStatusOptions>
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_HTTP_STATUS_OPTIONS}
      actionLabel="Look up"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="http-status-query">Status code, class or keyword</Label>
          <Input id="http-status-query" className="h-11 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="404" value={options.query} onChange={(event) => setOptions({ ...options, query: event.target.value })} />
          <p className="text-xs text-muted-foreground">Leave empty to list every registered code.</p>
        </div>
      )}
      specs={{ input: "Code, class or keyword", output: "Meaning" }}
    />
  );
}

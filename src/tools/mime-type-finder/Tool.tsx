import { FileType } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_MIME_OPTIONS, type MimeOptions } from "./engine";

export default function MimeTypeFinderTool() {
  return (
    <TextToolShell<MimeOptions>
      config={config}
      icon={FileType}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_MIME_OPTIONS}
      actionLabel="Find type"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="mime-query">File extension, file name or media type</Label>
          <Input id="mime-query" className="h-11 font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="png" value={options.query} onChange={(event) => setOptions({ ...options, query: event.target.value })} />
          <p className="text-xs text-muted-foreground">Leave empty to list everything this tool knows.</p>
        </div>
      )}
      specs={{ input: "Extension or media type", output: "Match" }}
    />
  );
}

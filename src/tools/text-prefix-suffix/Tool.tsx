import { WrapText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_PREFIX_SUFFIX_OPTIONS, type PrefixSuffixOptions } from "./engine";

export default function TextPrefixSuffixTool() {
  return (
    <TextToolShell<PrefixSuffixOptions>
      config={config}
      icon={WrapText}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_PREFIX_SUFFIX_OPTIONS}
      actionLabel="Add to every line"
      renderOptions={(options, setOptions) => (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-3">
            <div className="space-y-1">
              <Label htmlFor="line-prefix">Prefix (start of line)</Label>
              <Input id="line-prefix" className="h-11 w-56 font-mono" autoComplete="off" spellCheck={false} value={options.prefix} onChange={(event) => setOptions({ ...options, prefix: event.target.value })} placeholder="- " />
            </div>
            <div className="space-y-1">
              <Label htmlFor="line-suffix">Suffix (end of line)</Label>
              <Input id="line-suffix" className="h-11 w-56 font-mono" autoComplete="off" spellCheck={false} value={options.suffix} onChange={(event) => setOptions({ ...options, suffix: event.target.value })} placeholder=";" />
            </div>
          </div>
          <CheckOption label="Also add to empty lines" checked={options.includeEmptyLines} onChange={(includeEmptyLines) => setOptions({ ...options, includeEmptyLines })} />
        </div>
      )}
      specs={{ input: "Lines of text", output: "Text", maxSize: "1 MB" }}
    />
  );
}

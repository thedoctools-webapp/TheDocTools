import { Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import TextToolShell from "../text/TextToolShell";
import type { DuplicateOptions } from "./engine";
import config from "./tool.config";

export default function CsvDuplicateRemoverTool() {
  return (
    <TextToolShell<DuplicateOptions>
      config={config}
      icon={Trash2}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ ignoreCase: false }}
      actionLabel="Remove duplicates"
      renderOptions={(options, setOptions) => (
        <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
          <Checkbox checked={options.ignoreCase} onCheckedChange={(checked) => setOptions({ ignoreCase: checked === true })} />
          Ignore letter case
        </label>
      )}
      specs={{ input: "CSV with a header row", output: "CSV without repeated rows", maxSize: "1 MB" }}
    />
  );
}

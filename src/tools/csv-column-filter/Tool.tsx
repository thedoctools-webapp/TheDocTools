import { ListFilter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import type { ColumnFilterOptions } from "./engine";
import config from "./tool.config";

export default function CsvColumnFilterTool() {
  return (
    <TextToolShell<ColumnFilterOptions>
      config={config}
      icon={ListFilter}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ columns: "" }}
      actionLabel="Keep columns"
      renderOptions={(options, setOptions) => (
        <div className="space-y-2">
          <Label htmlFor="csv-filter-columns">Columns to keep</Label>
          <Input id="csv-filter-columns" value={options.columns} onChange={(event) => setOptions({ columns: event.target.value })} placeholder="1,3 or name,email" aria-describedby="csv-filter-columns-help" autoComplete="off" />
          <p id="csv-filter-columns-help" className="text-xs text-muted-foreground">Column numbers, ranges such as 2-4, or exact header names, separated by commas.</p>
        </div>
      )}
      specs={{ input: "CSV with a header row", output: "CSV with the chosen columns", maxSize: "1 MB" }}
    />
  );
}

import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import type { ColumnSortOptions } from "./engine";
import config from "./tool.config";

export default function CsvColumnSorterTool() {
  return (
    <TextToolShell<ColumnSortOptions>
      config={config}
      icon={ArrowUpDown}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ column: "1", direction: "asc" }}
      actionLabel="Sort rows"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="csv-sort-column">Sort by column</Label>
            <Input id="csv-sort-column" value={options.column} onChange={(event) => setOptions({ ...options, column: event.target.value })} placeholder="1 or a column name" autoComplete="off" />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Sort direction">
            {(["asc", "desc"] as const).map((direction) => (
              <Button key={direction} type="button" size="sm" variant={options.direction === direction ? "default" : "outline"} aria-pressed={options.direction === direction} onClick={() => setOptions({ ...options, direction })}>
                {direction === "asc" ? "Ascending" : "Descending"}
              </Button>
            ))}
          </div>
        </div>
      )}
      specs={{ input: "CSV with a header row", output: "Sorted CSV", maxSize: "1 MB" }}
    />
  );
}

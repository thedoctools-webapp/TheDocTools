import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import TextToolShell from "../text/TextToolShell";
import type { LineSortOptions, SortMode } from "./engine";
import config from "./tool.config";

const MODES: { value: SortMode; label: string }[] = [
  { value: "ascending", label: "Sort A to Z" },
  { value: "descending", label: "Sort Z to A" },
  { value: "shuffle", label: "Shuffle" },
];

export default function LineSorterTool() {
  return (
    <TextToolShell<LineSortOptions>
      config={config}
      icon={ArrowUpDown}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{ mode: "ascending", unique: false, caseSensitive: true }}
      actionLabel="Apply sorting"
      renderOptions={(options, setOptions) => (
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-foreground">Action</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Line sorting action">
              {MODES.map((mode) => (
                <Button key={mode.value} type="button" size="sm" variant={options.mode === mode.value ? "default" : "outline"} aria-pressed={options.mode === mode.value} onClick={() => setOptions({ ...options, mode: mode.value })}>
                  {mode.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <Switch id="line-sort-unique" checked={options.unique} onCheckedChange={(unique) => setOptions({ ...options, unique })} />
              <Label htmlFor="line-sort-unique">Remove duplicates</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="line-sort-case" checked={options.caseSensitive} onCheckedChange={(caseSensitive) => setOptions({ ...options, caseSensitive })} />
              <Label htmlFor="line-sort-case">Case sensitive</Label>
            </div>
          </div>
        </div>
      )}
      specs={{ input: "Text lines", output: "Sorted lines", maxSize: "1 MB" }}
    />
  );
}
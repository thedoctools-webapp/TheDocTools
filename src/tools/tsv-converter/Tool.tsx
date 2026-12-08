import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { TsvDirection, TsvOptions } from "./engine";
import config from "./tool.config";

const DIRECTIONS: { value: TsvDirection; label: string }[] = [
  { value: "auto", label: "Automatic" },
  { value: "csv-to-tsv", label: "CSV to TSV" },
  { value: "tsv-to-csv", label: "TSV to CSV" },
];

export default function TsvConverterTool() {
  return (
    <TextToolShell<TsvOptions>
      config={config}
      icon={ArrowUpDown}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ direction: "auto" }}
      actionLabel="Convert"
      renderOptions={(options, setOptions) => (
        <div className="space-y-2">
          <p className="text-sm font-medium text-foreground">Direction</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Conversion direction">
            {DIRECTIONS.map((item) => (
              <Button key={item.value} type="button" size="sm" variant={options.direction === item.value ? "default" : "outline"} aria-pressed={options.direction === item.value} onClick={() => setOptions({ direction: item.value })}>
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      specs={{ input: "CSV or TSV", output: "TSV or CSV", maxSize: "1 MB" }}
    />
  );
}

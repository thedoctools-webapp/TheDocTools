import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_TIMESTAMP_OPTIONS, type TimestampDirection, type TimestampOptions, type TimestampUnit } from "./engine";

const currentValue = (options: TimestampOptions) => {
  const now = Date.now();
  if (options.direction === "toTimestamp") return new Date(now).toISOString();
  return String(options.unit === "seconds" ? Math.floor(now / 1000) : now);
};

export default function TimestampConverterTool() {
  return (
    <TextToolShell<TimestampOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TIMESTAMP_OPTIONS}
      actionLabel={(options) => (options.direction === "toTimestamp" ? "Convert to timestamp" : "Convert to date")}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceButtons<TimestampDirection> label="Direction" value={options.direction} choices={[["toDate", "Timestamp to date"], ["toTimestamp", "Date to timestamp"]]} onChange={(direction) => setOptions({ ...options, direction, value: "" })} />
          {options.direction === "toDate" && (
            <ChoiceButtons<TimestampUnit> label="Timestamp unit" value={options.unit} choices={[["seconds", "Seconds"], ["milliseconds", "Milliseconds"]]} onChange={(unit) => setOptions({ ...options, unit })} />
          )}
          <div className="space-y-1">
            <Label htmlFor="timestamp-value">{options.direction === "toDate" ? `Unix timestamp in ${options.unit}` : "Date and time"}</Label>
            <div className="flex flex-wrap gap-2">
              <Input id="timestamp-value" className="h-11 min-w-0 flex-1 basis-56 font-mono" autoComplete="off" spellCheck={false} inputMode={options.direction === "toDate" ? "numeric" : "text"} placeholder={options.direction === "toDate" ? "1700000000" : "2026-12-09 14:30"} value={options.value} onChange={(event) => setOptions({ ...options, value: event.target.value })} />
              <Button type="button" variant="outline" className="h-11" onClick={() => setOptions({ ...options, value: currentValue(options) })}>Use current time</Button>
            </div>
          </div>
        </div>
      )}
      specs={{ input: "Timestamp or date", output: "Conversion" }}
    />
  );
}

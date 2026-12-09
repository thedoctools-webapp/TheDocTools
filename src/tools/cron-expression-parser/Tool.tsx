import { Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_CRON_OPTIONS, type CronOptions, type CronZone } from "./engine";

export default function CronExpressionParserTool() {
  return (
    <TextToolShell<CronOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CRON_OPTIONS}
      actionLabel="Parse cron expression"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceButtons<CronZone> label="Time zone for run times" value={options.zone} choices={[["utc", "UTC"], ["local", "My local time"]]} onChange={(zone) => setOptions({ ...options, zone })} />
          <div className="space-y-1">
            <Label htmlFor="cron-runs">Runs to list (1 to 20)</Label>
            <Input id="cron-runs" type="number" inputMode="numeric" min={1} max={20} step={1} className="h-11 w-28" value={Number.isFinite(options.runs) ? options.runs : ""} onChange={(event) => setOptions({ ...options, runs: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
          </div>
        </div>
      )}
      specs={{ input: "Five-field cron expression", output: "Schedule", maxSize: "1 MB" }}
    />
  );
}

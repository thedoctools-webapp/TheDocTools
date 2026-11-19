import { Clock3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { TimeDurationOptions } from "./engine";

export default function TimeDurationCalculatorTool() {
  return (
    <TextToolShell<TimeDurationOptions>
      config={config}
      icon={Clock3}
      colorClass="bg-role-productivity"
      specs={{ input: "Two hour and minute durations", output: "Combined time in four units" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ hours: "2", minutes: "30", additionalHours: "1", additionalMinutes: "45" }}
      actionLabel="Calculate duration"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-6 sm:grid-cols-2">
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="col-span-2 mb-2 text-sm font-medium">First duration</legend>
            <div className="space-y-2">
              <Label htmlFor="duration-hours">Hours</Label>
              <Input id="duration-hours" type="number" inputMode="numeric" min="0" step="1" value={options.hours} onChange={(event) => setOptions({ ...options, hours: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration-minutes">Minutes (0-59)</Label>
              <Input id="duration-minutes" type="number" inputMode="numeric" min="0" max="59" step="1" value={options.minutes} onChange={(event) => setOptions({ ...options, minutes: event.target.value })} />
            </div>
          </fieldset>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="col-span-2 mb-2 text-sm font-medium">Add another duration</legend>
            <div className="space-y-2">
              <Label htmlFor="duration-add-hours">Hours</Label>
              <Input id="duration-add-hours" type="number" inputMode="numeric" min="0" step="1" value={options.additionalHours} onChange={(event) => setOptions({ ...options, additionalHours: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration-add-minutes">Minutes (0-59)</Label>
              <Input id="duration-add-minutes" type="number" inputMode="numeric" min="0" max="59" step="1" value={options.additionalMinutes} onChange={(event) => setOptions({ ...options, additionalMinutes: event.target.value })} />
            </div>
          </fieldset>
        </div>
      )}
    />
  );
}
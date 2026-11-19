import { CalendarRange } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { DateDifferenceOptions } from "./engine";

export default function DateDifferenceCalculatorTool() {
  return (
    <TextToolShell<DateDifferenceOptions>
      config={config}
      icon={CalendarRange}
      colorClass="bg-role-productivity"
      specs={{ input: "Two calendar dates", output: "Difference in time units" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ startDate: "2024-01-01", endDate: "2025-12-31" }}
      actionLabel="Calculate difference"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="date-difference-start">Start Date</Label>
            <Input id="date-difference-start" type="date" value={options.startDate} onChange={(event) => setOptions({ ...options, startDate: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="date-difference-end">End Date</Label>
            <Input id="date-difference-end" type="date" value={options.endDate} onChange={(event) => setOptions({ ...options, endDate: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}
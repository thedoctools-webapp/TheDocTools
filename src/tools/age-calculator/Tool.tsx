import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { AgeOptions } from "./engine";

export default function AgeCalculatorTool() {
  return (
    <TextToolShell<AgeOptions>
      config={config}
      icon={CalendarDays}
      colorClass="bg-role-productivity"
      specs={{ input: "Date of birth", output: "Age and birthday summary" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ dateOfBirth: "" }}
      actionLabel="Calculate age"
      renderCustomInput={(options, setOptions) => (
        <div className="max-w-md space-y-2">
          <Label htmlFor="age-date-of-birth">Date of Birth</Label>
          <Input id="age-date-of-birth" type="date" value={options.dateOfBirth} onChange={(event) => setOptions({ ...options, dateOfBirth: event.target.value })} />
        </div>
      )}
    />
  );
}
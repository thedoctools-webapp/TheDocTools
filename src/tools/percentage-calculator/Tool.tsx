import { Percent } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { PercentageOptions } from "./engine";

export default function PercentageCalculatorTool() {
  return (
    <TextToolShell<PercentageOptions>
      config={config}
      icon={Percent}
      colorClass="bg-role-productivity"
      specs={{ input: "Number and percentage", output: "Calculation report" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ amount: "200", percentage: "15" }}
      actionLabel="Calculate percentages"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="percentage-amount">Number</Label>
            <Input id="percentage-amount" type="number" inputMode="decimal" value={options.amount} onChange={(event) => setOptions({ ...options, amount: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="percentage-rate">Percentage (%)</Label>
            <Input id="percentage-rate" type="number" inputMode="decimal" value={options.percentage} onChange={(event) => setOptions({ ...options, percentage: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}